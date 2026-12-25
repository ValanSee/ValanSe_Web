'use client'

import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { Icon } from '@/components/ui/icon'
import { voteOption, VoteResponse } from '@/api/votes'
import { getAccessToken } from '@/utils/tokenUtils'
import {
  clearPendingVote,
  peekPendingVote,
  releasePendingVoteClaim,
  tryClaimPendingVoteSubmit,
} from '@/utils/authRedirect'
import { Chip } from '@/components/ui/chip'
import VsBadge from '@/components/_shared/vsBadge'
import HorizontalScroll from '@/components/_shared/horizontalScroll'
import { useVoteAction } from '@/hooks/utils/useVoteAction'
import { cn } from '@/lib/utils'
import { trackEvent } from '@/lib/analytics'
import { getPollLeader, type PollLeader } from '@/utils/pollLeader'
import { PollOptionsSkeleton } from './pollOptionsSkeleton'

function toLeaderText(leader: PollLeader) {
  if (!leader) return null
  return leader.type === 'leader'
    ? `지금까지 가장 많이 고른 답은 ‘${leader.content}’`
    : '지금은 답이 팽팽하게 갈려요'
}

/** 투표·취소 반영 후의 결과 (부모 데이터 갱신용) */
export type VoteChangeResult = {
  voted: boolean
  votedOptionId: number | null
  totalVoteCount: number
  optionCounts: { optionId: number; voteCount: number }[]
}

type PollCardOption = {
  optionId: number
  content: string
  imageUrl?: string | null
  vote_count: number
}

/** 투표 응답을 선택지 득표 수에 반영 (state 갱신과 결과 생성에 함께 사용) */
function applyVoteToOptions(
  prev: PollCardOption[],
  response: VoteResponse,
  prevSelectedId: number | null,
): PollCardOption[] {
  return prev.map((opt) => {
    if (opt.optionId === response.voteOptionId) {
      return { ...opt, vote_count: response.voteOptionCount }
    }
    if (prevSelectedId === opt.optionId && response.voted) {
      return { ...opt, vote_count: Math.max(0, opt.vote_count - 1) }
    }
    return opt
  })
}

interface PollCardProps {
  voteId: number | string
  createdBy: string
  creatorTitle?: string | null
  title: string
  content?: string | null
  options: PollCardOption[]
  totalParticipants: number
  hasVoted?: boolean
  votedOptionLabel?: string | null
  postLoginReturnPath: string
  /**
   * false 면 로그인 기준 상세(hasVoted 등) 동기화 전 — 클릭·pending vote 자동 제출을 막음.
   * SSR 초기 데이터는 비로그인 기준이라 hasVoted 가 항상 false.
   */
  ready?: boolean
  /** false 면 로그인 리디렉트 후 pending vote 자동 제출을 막음 (로그인 기준 hasVoted 미확인) */
  pendingVoteReady?: boolean
  /** 투표·취소 결과를 부모에 알림 */
  onVoteChange?: (result: VoteChangeResult) => void
  /** GA vote 이벤트용 카테고리 */
  category?: string
}

/**
 * 투표 카드. Figma 노드 6397:26836 참조.
 *
 * - 미투표: 옵션 A/B G50 배경, V300 텍스트. 클릭 시 V200 배경 white 텍스트
 * - 투표 후: 선택한 옵션 V200 배경 · white 텍스트 + check 아이콘.
 *   미선택 옵션은 G50 배경 + 결과 바(Y300) 오버레이 + %
 */
function PollCard({
  voteId,
  createdBy,
  creatorTitle,
  title,
  content,
  options = [],
  totalParticipants,
  hasVoted = false,
  votedOptionLabel,
  postLoginReturnPath,
  ready = true,
  pendingVoteReady = true,
  onVoteChange,
  category,
}: PollCardProps) {
  const [voted, setVoted] = useState(hasVoted)
  const [selectedId, setSelectedId] = useState<number | null>(() => {
    if (hasVoted && votedOptionLabel) {
      const idx = votedOptionLabel.charCodeAt(0) - 65
      return options[idx]?.optionId ?? null
    }
    return null
  })
  const [localOptions, setLocalOptions] = useState(options)
  const [localTotalParticipants, setLocalTotalParticipants] =
    useState(totalParticipants)
  const [pendingClaimRunning, setPendingClaimRunning] = useState(false)
  const leaderText = toLeaderText(
    getPollLeader(
      localOptions.map((o) => ({
        content: o.content,
        voteCount: o.vote_count,
      })),
      localTotalParticipants,
    ),
  )
  const onVoteChangeRef = useRef(onVoteChange)
  onVoteChangeRef.current = onVoteChange

  const localOptionsRef = useRef(localOptions)
  localOptionsRef.current = localOptions
  const selectedIdRef = useRef(selectedId)
  selectedIdRef.current = selectedId

  const applyVoteResponse = useCallback(
    (response: VoteResponse, prevSelectedId: number | null) => {
      const nextOptions = applyVoteToOptions(
        localOptionsRef.current,
        response,
        prevSelectedId,
      )
      const votedOptionId = response.voted ? response.voteOptionId : null
      localOptionsRef.current = nextOptions
      selectedIdRef.current = votedOptionId
      setVoted(response.voted)
      setSelectedId(votedOptionId)
      setLocalTotalParticipants(response.totalVoteCount)
      setLocalOptions(nextOptions)
      onVoteChangeRef.current?.({
        voted: response.voted,
        votedOptionId,
        totalVoteCount: response.totalVoteCount,
        optionCounts: nextOptions.map((o) => ({
          optionId: o.optionId,
          voteCount: o.vote_count,
        })),
      })
    },
    [],
  )

  const { submit, isVoting } = useVoteAction({
    voteId,
    detailHref: postLoginReturnPath,
    onVoted: (response) => {
      applyVoteResponse(response, selectedIdRef.current)
    },
    analytics: { source: 'detail', category },
  })

  // 로그인 리디렉트 후 pending vote 자동 제출
  useEffect(() => {
    if (!ready || !pendingVoteReady) return
    const pending = peekPendingVote()
    if (!pending || Number(pending.voteId) !== Number(voteId)) return
    if (!getAccessToken()) return
    if (hasVoted) {
      clearPendingVote()
      return
    }
    if (!localOptions.some((o) => o.optionId === pending.optionId)) return
    if (!tryClaimPendingVoteSubmit(voteId)) return

    let cancelled = false
    void (async () => {
      try {
        setPendingClaimRunning(true)
        const response = await voteOption(voteId, pending.optionId)
        if (cancelled) return
        clearPendingVote()
        applyVoteResponse(response, null)
        if (response.voted) {
          // 로그인 전에 고른 선택지를 로그인 후 자동 제출한 경우
          trackEvent('vote', {
            vote_id: Number(voteId),
            option_id: pending.optionId,
            source: 'detail',
            category,
            after_login: true,
          })
        }
      } catch {
        if (!cancelled) alert('투표에 실패했습니다.')
      } finally {
        releasePendingVoteClaim()
        if (!cancelled) setPendingClaimRunning(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [
    ready,
    pendingVoteReady,
    voteId,
    hasVoted,
    localOptions,
    applyVoteResponse,
    category,
  ])

  const disabled = isVoting || pendingClaimRunning
  const handleSelect = (optionId: number) => {
    if (!ready) return
    submit(optionId)
  }
  const hasImages = localOptions.some((o) => o.imageUrl)

  const percentOf = (voteCount: number) =>
    localTotalParticipants > 0
      ? Math.round((voteCount / localTotalParticipants) * 100)
      : 0

  return (
    <>
      <article className="flex flex-col gap-4 rounded-2xl bg-card p-5 shadow-[0_0_4px_rgba(0,0,0,0.08)]">
        <div className="flex items-center gap-2">
          {creatorTitle && (
            <Chip size="s" status="secondary">
              {creatorTitle}
            </Chip>
          )}
          <span className="typo-body-c-01 text-brand-gray-100">
            {createdBy}
          </span>
        </div>
        <h1 className="typo-heading-04 text-foreground">{title}</h1>
        {content && (
          <p className="typo-body-a-01 whitespace-pre-wrap text-brand-gray-200">
            {content}
          </p>
        )}

        {/* 동기화 전 + 로그인 사용자면 CSS 로 선택지를 숨기고 스켈레톤 노출 (globals.css) */}
        <div data-poll-pending={ready ? undefined : ''} className="contents">
          <div data-poll-options className="flex flex-col gap-4">
            {hasImages ? (
              <HorizontalScroll className="-mx-5 px-5" shadow={false}>
                <div className="flex items-start gap-3">
                  {localOptions.map((option, idx) => {
                    const isSelected = selectedId === option.optionId
                    const unvotedAfterVote = voted && !isSelected
                    const label = String.fromCharCode(65 + idx)
                    return (
                      <Fragment key={option.optionId ?? idx}>
                        {idx > 0 && (
                          <div className="relative flex h-[152px] w-0 shrink-0 items-center">
                            <span className="typo-title-04 absolute left-1/2 flex h-9 w-9 -translate-x-1/2 items-center justify-center rounded-full bg-card text-foreground shadow-[0_0_4px_rgba(0,0,0,0.12)]">
                              VS
                            </span>
                          </div>
                        )}
                        <div className="flex w-[152px] shrink-0 flex-col gap-2">
                          <div className="relative h-[152px] w-full overflow-hidden rounded-xl bg-brand-gray-50">
                            {option.imageUrl ? (
                              <Image
                                src={option.imageUrl}
                                alt={option.content}
                                fill
                                sizes="152px"
                                className="object-cover"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center text-brand-gray-100">
                                <Icon
                                  icon="tabler:photo-off"
                                  width={28}
                                  aria-hidden
                                />
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleSelect(option.optionId)}
                            disabled={disabled}
                            aria-pressed={isSelected}
                            className={cn(
                              'flex min-h-12 items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition-colors',
                              isSelected
                                ? 'bg-primary text-primary-foreground'
                                : unvotedAfterVote
                                  ? 'bg-brand-gray-200 text-primary-foreground'
                                  : 'bg-brand-gray-50 text-primary hover:bg-brand-violet-50',
                              disabled && 'cursor-not-allowed opacity-70',
                            )}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <span className="typo-heading-06">{label}</span>
                              <span className="typo-label-02 truncate">
                                {option.content}
                              </span>
                            </span>
                            {isSelected && (
                              <Icon
                                icon="tabler:check"
                                className="shrink-0 text-primary-foreground"
                                width={18}
                                aria-hidden
                              />
                            )}
                            {unvotedAfterVote && (
                              <span className="typo-label-02 shrink-0 text-primary-foreground">
                                {percentOf(option.vote_count)}%
                              </span>
                            )}
                          </button>
                        </div>
                      </Fragment>
                    )
                  })}
                </div>
              </HorizontalScroll>
            ) : (
              <div className="relative flex flex-col gap-3">
                {localOptions.map((option, idx) => {
                  const isSelected = selectedId === option.optionId
                  const unvotedAfterVote = voted && !isSelected
                  return (
                    <Fragment key={option.optionId ?? idx}>
                      {/* VS 는 두 버튼 사이 간격 한가운데에 둔다. 묶음 정중앙에 두면 선택지 높이가 다를 때 긴 쪽 문구를 가림.
                          높이 0 칸이 gap 을 한 번 더 만들어 -my-1.5 로 상쇄 (12 + 12 - 6 - 6 = 12) */}
                      {idx === 1 && localOptions.length === 2 && (
                        <div className="relative z-20 -my-1.5 h-0">
                          <VsBadge />
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => handleSelect(option.optionId)}
                        disabled={disabled}
                        aria-pressed={isSelected}
                        className={cn(
                          'relative flex min-h-14 items-center gap-3 overflow-hidden rounded-xl px-4 py-3 text-left transition-colors',
                          isSelected
                            ? 'bg-primary text-primary-foreground'
                            : unvotedAfterVote
                              ? 'bg-brand-gray-200 text-primary-foreground'
                              : 'bg-brand-gray-50 text-primary hover:bg-brand-violet-50',
                          disabled && 'cursor-not-allowed opacity-70',
                        )}
                      >
                        <div className="relative z-10 flex w-full items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <span className="typo-heading-06">
                              {String.fromCharCode(65 + idx)}
                            </span>
                            <span className="typo-label-02">
                              {option.content}
                            </span>
                          </div>
                          {isSelected && (
                            <Icon
                              icon="tabler:check"
                              className="text-primary-foreground"
                              width={20}
                              aria-hidden
                            />
                          )}
                          {unvotedAfterVote && (
                            <span className="typo-label-02 text-primary-foreground">
                              {percentOf(option.vote_count)}%
                            </span>
                          )}
                        </div>
                      </button>
                    </Fragment>
                  )
                })}
              </div>
            )}

            <div className="flex flex-col gap-1">
              <div className="typo-label-03 text-primary">
                {localTotalParticipants.toLocaleString()}명 참여 중
              </div>
              {/* 투표 전 1위 답만 공개 — 비율은 투표 후. 본문 텍스트라 검색·AI 답변이 인용할 수 있다 */}
              {!voted && leaderText && (
                <p className="typo-body-c-02 text-brand-gray-200">
                  {leaderText}
                </p>
              )}
            </div>
          </div>
          <PollOptionsSkeleton
            hasImages={hasImages}
            options={localOptions}
            leaderText={leaderText}
          />
        </div>
      </article>
    </>
  )
}

export default PollCard
