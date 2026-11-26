'use client'

import { useState } from 'react'
import Link from 'next/link'
import { isAxiosError } from 'axios'
import { useVoteAction } from '@/hooks/utils/useVoteAction'
import { useCountdown } from '@/hooks/utils/useCountdown'
import AlarmClockIcon from '@/components/_shared/icons/alarmClockIcon'
import PointCoinIcon from '@/components/_shared/icons/pointCoinIcon'
import { cn } from '@/lib/utils'
import type { DailyVoteToday } from '@/types/dailyVote'
import HeroOptionButton from './heroOptionButton'
import {
  afterVoteMessage,
  beforeVoteMessage,
  percent,
  rewardChip,
  type TodayRewardState,
} from './todayBalanceCopy'

type LoggedInRewardState = Exclude<TodayRewardState, 'guest'>

/** 스토리·테스트용 초기 상태 시드 (운영 코드에서는 넘기지 않는다) */
export interface TodayBalanceCardSeed {
  selectedOptionId?: number | null
  rewardState?: LoggedInRewardState
  tally?: { aCount: number; bCount: number }
}

interface Props {
  data: DailyVoteToday
  isLoggedIn: boolean
  /** 자정(endsAt)이 지나면 한 번 호출 — 오늘 게임 다시 조회 */
  onExpire?: () => void
  /** 투표가 404 (오늘 게임이 삭제·교체됨) 일 때 — 오늘 게임 다시 조회 */
  onStale?: () => void
  initialState?: TodayBalanceCardSeed
}

/**
 * 홈 최상단 "오늘의 밸런스" 히어로 카드.
 * 자정 마감 배지 + 남은 시간 타이머 + 질문 + 두 선택지 + 오늘 표 비율 + 상황 메시지 + 보상 칩.
 * 비율·메시지는 오늘 표(todayACount/todayBCount) 기준이다.
 */
export default function TodayBalanceCard({
  data,
  isLoggedIn,
  onExpire,
  onStale,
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

  const { submit, isVoting } = useVoteAction({
    voteId: data.voteId,
    detailHref,
    analytics: { source: 'home' },
    onVoted: (res, optionId) => {
      setSelectedId(res.voted ? optionId : null)
      const daily = res.daily
      if (!daily) return
      if (daily.todayTally) setTally(daily.todayTally)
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

  return (
    <article className="bg-hero-trending relative overflow-hidden rounded-2xl p-4 shadow-[0_0_4px_rgba(0,0,0,0.08)] duration-500 animate-in fade-in slide-in-from-bottom-2">
      {topRow}
      {question}
      {options}
      {ratio}
      <p className="typo-body-c-02 mt-2 text-center text-primary-foreground">
        {message}
      </p>
      <div className="flex justify-center">{chip}</div>
    </article>
  )
}
