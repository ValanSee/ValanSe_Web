'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { isAxiosError } from 'axios'
import { useVoteAction } from '@/hooks/utils/useVoteAction'
import { useCountdown } from '@/hooks/utils/useCountdown'
import AlarmClockIcon from '@/components/_shared/icons/alarmClockIcon'
import FlameIcon from '@/components/_shared/icons/flameIcon'
import PointCoinIcon from '@/components/_shared/icons/pointCoinIcon'
import { cn } from '@/lib/utils'
import type { DailyVoteStreak, DailyVoteToday } from '@/types/dailyVote'
import HeroOptionButton from './heroOptionButton'
import {
  afterVoteMessage,
  beforeVoteMessage,
  percent,
  rewardChip,
  streakAchievementChip,
  streakLine,
  type TodayRewardState,
} from './todayBalanceCopy'

type LoggedInRewardState = Exclude<TodayRewardState, 'guest'>

/** 스토리·테스트용 초기 상태 시드 (운영 코드에서는 넘기지 않는다) */
export interface TodayBalanceCardSeed {
  selectedOptionId?: number | null
  rewardState?: LoggedInRewardState
  tally?: { aCount: number; bCount: number }
  streak?: DailyVoteStreak | null
}

interface Props {
  data: DailyVoteToday
  /** 내 연속 참여 현황 (비로그인·없음이면 줄을 숨긴다). 매 렌더 props 에서 읽으므로 마운트 뒤 재조회로 늦게 와도 반영된다. 투표 응답의 streak 이 오면 그 값이 우선 */
  streak?: DailyVoteStreak | null
  isLoggedIn: boolean
  /**
   * 로그인 기준 내 참여(my) 동기화 중. 토큰 보유자에겐 선택지~보상 칩 자리에 스켈레톤
   * (노출은 globals.css 의 html[data-has-token] [data-daily-pending] 규칙 → SSR 첫 페인트부터 적용)
   */
  syncing?: boolean
  /** 자정(endsAt)이 지나면 한 번 호출 — 오늘 게임 다시 조회 */
  onExpire?: () => void
  /** 투표가 404 (오늘 게임이 삭제·교체됨) 일 때 — 오늘 게임 다시 조회 */
  onStale?: () => void
  /**
   * 비로그인 때 고른 선택지 (로그인 후 홈으로 돌아와 꺼낸 pending vote).
   * 값이 들어오면 한 번만 제출하고 onPendingVoteHandled 를 호출한다
   */
  pendingOptionId?: number | null
  onPendingVoteHandled?: () => void
  initialState?: TodayBalanceCardSeed
}

/**
 * 홈 최상단 "오늘의 밸런스" 히어로 카드.
 * 자정 마감 배지 + 남은 시간 타이머 + 질문 + 두 선택지 + 오늘 표 비율 + 상황 메시지 + 보상 칩.
 * 비율·메시지는 오늘 표(todayACount/todayBCount) 기준이다.
 */
export default function TodayBalanceCard({
  data,
  streak: initialStreak,
  isLoggedIn,
  syncing,
  onExpire,
  onStale,
  pendingOptionId,
  onPendingVoteHandled,
  initialState,
}: Props) {
  const detailHref = `/poll/${data.voteId}`
  const [selectedId, setSelectedId] = useState<number | null>(
    initialState?.selectedOptionId !== undefined
      ? initialState.selectedOptionId
      : (data.my?.currentOptionId ?? null),
  )
  const [tally, setTally] = useState(
    initialState?.tally ?? {
      aCount: data.todayACount,
      bCount: data.todayBCount,
    },
  )
  const [rewardState, setRewardState] = useState<LoggedInRewardState>(
    initialState?.rewardState ?? (data.my ? 'participated' : 'notParticipated'),
  )

  // 투표 응답으로 받은 streak 만 state 로 들고, 나머지는 props 에서 파생 (재조회 후 리마운트 없이 반영)
  const [streakFromVote, setStreakFromVote] = useState<DailyVoteStreak | null>(
    initialState?.streak ?? null,
  )

  // 같은 게임의 새 데이터(로그인 기준 첫 동기화로 my 가 채워짐 등)가 오면 다시 마운트하지 않고 상태만 맞춘다.
  // 렌더 중 이전 props 와 비교해 갱신하는 React 권장 패턴 (게임이 바뀌면 부모가 key 로 다시 마운트)
  const [syncedData, setSyncedData] = useState(data)
  if (syncedData !== data) {
    // 부모 key 가 바뀌지 않고 게임만 바뀌는 경우 대비: 이전 게임의 투표 응답 streak 은 버린다
    if (data.voteId !== syncedData.voteId) setStreakFromVote(null)
    setSyncedData(data)
    setSelectedId(data.my?.currentOptionId ?? null)
    setTally({ aCount: data.todayACount, bCount: data.todayBCount })
    setRewardState(data.my ? 'participated' : 'notParticipated')
  }

  const { submit, isVoting } = useVoteAction({
    voteId: data.voteId,
    // 비로그인 투표는 로그인 후 홈으로 돌아와 이 카드가 제출한다 (상세는 예전 투표자면 pending 을 버리고 오늘 참여도 못 보여 줌)
    detailHref: '/',
    allowAnonymous: false,
    analytics: { source: 'home' },
    onVoted: (res, optionId) => {
      setSelectedId(res.voted ? optionId : null)
      const daily = res.daily
      if (!daily) return
      if (daily.todayTally) setTally(daily.todayTally)
      if (daily.streak) {
        const nextStreak = daily.streak
        // 서버는 그날 두 번째 요청부터 rewarded 를 비우므로, 비어 있으면 앞서 받은 달성 칩을 유지
        setStreakFromVote((prev) =>
          nextStreak.rewarded.length === 0 && prev?.rewarded.length
            ? { ...nextStreak, rewarded: prev.rewarded }
            : nextStreak,
        )
      }
      // 포인트를 실제로 받았을 때만 "받았어요". alreadyRewarded 는 "오늘 이미 참여"
      if (daily.reward?.point > 0) setRewardState('justRewarded')
      else if (daily.reward?.alreadyRewarded) {
        setRewardState((prev) =>
          prev === 'justRewarded' ? prev : 'participated',
        )
      }
    },
    onError: (e) => {
      if (onStale && isAxiosError(e) && e.response?.status === 404) {
        onStale()
        return true
      }
      return false
    },
  })

  // 로그인 후 돌아온 pending vote 를 한 번만 제출 → 응답의 daily 로 선택·비율·+3P 칩 갱신
  const pendingSubmittedRef = useRef(false)
  useEffect(() => {
    if (pendingOptionId == null || pendingSubmittedRef.current) return
    pendingSubmittedRef.current = true
    onPendingVoteHandled?.()
    void submit(pendingOptionId, { afterLogin: true })
  }, [pendingOptionId, onPendingVoteHandled, submit])

  const remaining = useCountdown(data.endsAt, onExpire) ?? '--:--:--'

  const optionA = data.options.find((o) => o.label === 'A') ?? data.options[0]
  const optionB = data.options.find((o) => o.label === 'B') ?? data.options[1]
  const [aPct, bPct] = percent(tally.aCount, tally.bCount)
  const current: DailyVoteToday = {
    ...data,
    todayACount: tally.aCount,
    todayBCount: tally.bCount,
  }
  const hasVoted = selectedId !== null
  const message = hasVoted
    ? afterVoteMessage(current, selectedId)
    : beforeVoteMessage(current)
  const reward: TodayRewardState = isLoggedIn ? rewardState : 'guest'
  const rewardLinked = reward === 'justRewarded' || reward === 'participated'

  const topRow = (
    <div className="flex items-center justify-between">
      <span className="typo-label-01 inline-flex items-center gap-1 rounded-full bg-brand-yellow-300 py-1 pl-2 pr-3 text-brand-black">
        <AlarmClockIcon size={14} />
        오늘 자정 마감
      </span>
      <span
        role="timer"
        aria-label={`마감까지 ${remaining}`}
        className="typo-label-01 inline-flex items-center gap-1 rounded-full bg-brand-black/20 py-1 pl-2 pr-3 tabular-nums text-primary-foreground"
      >
        <AlarmClockIcon size={13} />
        {remaining}
      </span>
    </div>
  )

  const question = (
    <Link href={detailHref} className="mt-3 block">
      <h2 className="typo-heading-05 text-balance text-center text-primary-foreground">
        {data.question}
      </h2>
    </Link>
  )

  const options = (
    <div className="relative mt-4 grid grid-cols-2 gap-2">
      {optionA && (
        <HeroOptionButton
          accent
          label={optionA.content}
          selected={selectedId === optionA.id}
          percent={hasVoted ? aPct : undefined}
          disabled={isVoting}
          onClick={() => submit(optionA.id)}
        />
      )}
      {optionB && (
        <HeroOptionButton
          accent
          label={optionB.content}
          selected={selectedId === optionB.id}
          percent={hasVoted ? bPct : undefined}
          disabled={isVoting}
          onClick={() => submit(optionB.id)}
        />
      )}
      <span
        className="typo-title-04 pointer-events-none absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-card text-foreground"
        aria-hidden
      >
        VS
      </span>
    </div>
  )

  const ratio = (
    <div className="mt-3 flex items-center gap-2">
      <div
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-primary-foreground/30"
        role="img"
        aria-label={`${optionA?.content ?? 'A'} ${aPct}% : ${bPct}% ${optionB?.content ?? 'B'}`}
      >
        <span
          className="block h-full rounded-full bg-brand-yellow-300 transition-[width] duration-500"
          style={{ width: `${aPct}%` }}
        />
      </div>
      <span className="typo-body-c-03 shrink-0 text-primary-foreground/80">
        오늘 기준
      </span>
    </div>
  )

  const chipContent = (
    <>
      <PointCoinIcon size={14} />
      {rewardChip(reward)}
    </>
  )
  const chipClass = cn(
    'typo-label-01 mt-3 inline-flex items-center gap-1 rounded-full py-1 pl-2 pr-3',
    rewardLinked
      ? 'bg-card text-primary'
      : 'bg-primary-foreground/20 text-primary-foreground',
  )
  const chip = rewardLinked ? (
    <Link href={detailHref} className={chipClass}>
      {chipContent}
    </Link>
  ) : (
    <span className={chipClass}>{chipContent}</span>
  )

  const streak = streakFromVote ?? initialStreak ?? data.myStreak ?? null
  const streakText = isLoggedIn && streak ? streakLine(streak) : null
  // 달성 칩은 투표 응답에서 받은 rewarded 만 (GET 은 항상 빈 배열)
  const achievements =
    isLoggedIn && streakFromVote
      ? streakFromVote.rewarded
          .map((r) => streakAchievementChip(streakFromVote.current, r))
          .filter((t): t is string => t !== null)
      : []

  const messageLine = (
    <p className="typo-body-c-02 mt-2 break-keep text-center text-primary-foreground">
      {message}
    </p>
  )

  const streakBlock = (
    <>
      {achievements.length > 0 && (
        <div className="mt-2 flex flex-col items-center gap-1">
          {achievements.map((text) => (
            <span
              key={text}
              className="typo-label-01 inline-flex items-center gap-1 rounded-full bg-brand-yellow-300 py-1 pl-2 pr-3 text-brand-black"
            >
              <PointCoinIcon size={14} />
              {text}
            </span>
          ))}
        </div>
      )}
      {streakText && (
        <p className="typo-body-c-03 mt-2 flex items-center justify-center gap-1 text-primary-foreground/80">
          <FlameIcon size={14} />
          {streakText}
        </p>
      )}
    </>
  )

  const skeleton = (
    <div data-daily-skeleton aria-hidden className="absolute inset-0">
      <div className="flex h-full animate-pulse flex-col">
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="h-12 rounded-xl bg-card/30" />
          <div className="h-12 rounded-xl bg-card/30" />
        </div>
        <div className="mt-3 h-1.5 rounded-full bg-card/30" />
        <div className="mx-auto mt-3 h-4 w-3/5 rounded bg-card/30" />
        <div className="mx-auto mt-3 h-6 w-28 rounded-full bg-card/30" />
      </div>
    </div>
  )

  return (
    // 등장 애니메이션은 두지 않는다 (페이지 전환 애니메이션과 겹치고, 다시 마운트될 때마다 카드가 다시 떠올라 깜빡임)
    <article
      id="today-balance"
      data-daily-pending={syncing ? '' : undefined}
      className="bg-hero-trending relative overflow-hidden rounded-2xl p-4 shadow-[0_0_4px_rgba(0,0,0,0.08)]"
    >
      {topRow}
      {question}
      <div className="relative">
        {/* 동기화 전엔 visibility 로만 가려 자리를 유지 → 내 참여가 반영돼도 높이가 그대로 */}
        <div data-daily-content>
          {options}
          {ratio}
          {messageLine}
          <div className="flex justify-center">{chip}</div>
          {streakBlock}
        </div>
        {skeleton}
      </div>
    </article>
  )
}
