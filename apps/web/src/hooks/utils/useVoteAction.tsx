'use client'

import { useCallback, useState } from 'react'
import { isAxiosError } from 'axios'
import { voteOption, voteOptionAnonymous, type VoteResponse } from '@/api/votes'
import { getAccessToken } from '@/utils/tokenUtils'
import { getOrCreateAnonId } from '@/utils/anonId'
import { toast } from '@/components/ui/toaster'
import { setPendingVote } from '@/utils/authRedirect'
import { useGoToLogin } from './useGoToLogin'
import { trackEvent } from '@/lib/analytics'

interface Options {
  voteId: number | string
  /** 비로그인 투표 시 로그인 후 돌아올 경로 (pending vote 를 소비하는 화면) */
  detailHref: string
  onVoted?: (response: VoteResponse, optionId: number) => void
  /** 투표 API 에러를 호출부가 직접 처리할 때 true 를 돌려준다 (false/없음 → 기본 alert) */
  onError?: (error: unknown) => boolean
  /** 비로그인도 로그인 없이 바로 투표 (기본 true). false 면 기존 로그인 이동 */
  allowAnonymous?: boolean
  /** GA vote 이벤트 파라미터 — 어느 화면에서 투표했는지 */
  analytics?: { source: 'detail' | 'list' | 'home'; category?: string }
}

/**
 * 카드 리스트/상세에서 공용으로 사용하는 투표 액션.
 * - 미로그인이면 익명 ID 로 바로 투표 (allowAnonymous false·ID 생성 불가 시 아래 흐름)
 * - 미로그인 폴백: pending 저장 후 바로 로그인 페이지로 이동 (로그인 후 상세에서 자동 제출)
 * - 로그인 상태면 voteOption API 호출 · onVoted 콜백 실행
 */
export function useVoteAction({
  voteId,
  detailHref,
  onVoted,
  onError,
  allowAnonymous = true,
  analytics,
}: Options) {
  const goToLogin = useGoToLogin()
  const [isVoting, setIsVoting] = useState(false)

  const submit = useCallback(
    /** afterLogin: 로그인 전에 고른 선택지를 로그인 후 자동 제출하는 경우 (GA after_login) */
    async (optionId: number, { afterLogin = false } = {}) => {
      if (isVoting) return
      const loggedIn = !!getAccessToken()
      const anonId = !loggedIn && allowAnonymous ? getOrCreateAnonId() : null
      if (!loggedIn && !anonId) {
        // 투표하려다 로그인 벽에 막힌 수 — 로그인 후 자동 제출되면 vote(after_login) 로 이어진다
        trackEvent('vote_attempt', {
          vote_id: Number(voteId),
          option_id: optionId,
          source: analytics?.source,
          category: analytics?.category,
        })
        setPendingVote(voteId, optionId)
        goToLogin(detailHref)
        return
      }
      try {
        setIsVoting(true)
        const response = anonId
          ? await voteOptionAnonymous(voteId, optionId, anonId)
          : await voteOption(voteId, optionId)
        onVoted?.(response, optionId)
        // 같은 API 가 투표 취소도 처리 → 실제 투표(voted)일 때만 집계
        if (response.voted) {
          trackEvent('vote', {
            vote_id: Number(voteId),
            option_id: optionId,
            source: analytics?.source,
            category: analytics?.category,
            ...(anonId && { anonymous: true }),
            ...(afterLogin && { after_login: true }),
          })
        }
      } catch (e) {
        if (onError?.(e)) return
        console.error('투표 실패:', e)
        if (isAxiosError(e) && e.response?.status === 429) {
          toast('잠시 후 다시 시도해 주세요')
          return
        }
        alert('투표에 실패했습니다.')
      } finally {
        setIsVoting(false)
      }
    },
    [
      voteId,
      detailHref,
      onVoted,
      onError,
      allowAnonymous,
      analytics,
      isVoting,
      goToLogin,
    ],
  )

  return { submit, isVoting }
}
