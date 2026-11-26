'use client'

import { useState } from 'react'
import Link from 'next/link'
import Header from '@/components/_shared/header'
import EmptyState from '@/components/_shared/emptyState'
import { Button } from '@/components/ui/button'
import { fetchDailyVotes } from '@/api/dailyVote'
import { percent } from '@/components/pages/main/todayBalanceCopy'
import { formatTodayDate } from '@/components/pages/today/todayDate'
import { cn } from '@/lib/utils'
import { DESKTOP_PAGE_COLUMN } from '@/constants/layout'
import type { DailyVoteSummary } from '@/types/dailyVote'

interface Props {
  /** 서버에서 받은 첫 페이지 (실패 시 빈 목록) */
  initialItems: DailyVoteSummary[]
  initialNextCursor: string | null
}

/** 목록 항목 한 줄 요약. 승리 선택지를 강조한다 */
function TodayListItem({ item }: { item: DailyVoteSummary }) {
  const [aPct, bPct] = percent(item.aCount ?? 0, item.bCount ?? 0)
  const aWins = item.winner === 'A'
  const bWins = item.winner === 'B'
  return (
    <li>
      <Link
        href={`/today/${item.date}`}
        className="flex flex-col gap-1 rounded-2xl bg-brand-gray-50 px-4 py-3 active:scale-[0.99]"
      >
        <span className="typo-label-01 text-muted-foreground">
          {formatTodayDate(item.date)}
        </span>
        <span className="typo-title-02 text-foreground">{item.question}</span>
        <span className="typo-body-c-02 text-brand-gray-200">
          <span className={cn(aWins && 'typo-title-03 text-primary')}>
            {item.optionA} {aPct}%
          </span>
          {' : '}
          <span className={cn(bWins && 'typo-title-03 text-primary')}>
            {bPct}% {item.optionB}
          </span>
        </span>
      </Link>
    </li>
  )
}

/** 지난 오늘의 밸런스 모아보기. 첫 페이지는 SSR, 더보기는 nextCursor 로 클라이언트 조회 */
export default function TodayListPage({
  initialItems,
  initialNextCursor,
}: Props) {
  const [items, setItems] = useState(initialItems)
  const [nextCursor, setNextCursor] = useState(initialNextCursor)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)

  const loadMore = async () => {
    if (!nextCursor || loading) return
    setLoading(true)
    setFailed(false)
    try {
      const res = await fetchDailyVotes(nextCursor)
      setItems((prev) => [...prev, ...res.items])
      setNextCursor(res.nextCursor)
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className={cn(
        'flex min-h-screen flex-col bg-card pb-24',
        DESKTOP_PAGE_COLUMN,
      )}
    >
      <Header title="지난 오늘의 밸런스" showBackButton />
      <main className="flex flex-col gap-3 px-4 pt-2">
        {items.length === 0 ? (
          <EmptyState text="아직 지난 오늘의 밸런스가 없어요" />
        ) : (
          <ul className="flex flex-col gap-3">
            {items.map((item) => (
              <TodayListItem key={item.date} item={item} />
            ))}
          </ul>
        )}
        {nextCursor && (
          <div className="flex flex-col items-center gap-2">
            {failed && (
              <p className="typo-body-c-02 text-brand-gray-100">
                불러오지 못했어요. 다시 시도해 주세요
              </p>
            )}
            <Button
              variant="secondary"
              size="l"
              fullWidth
              disabled={loading}
              onClick={() => void loadMore()}
            >
              {loading ? '불러오는 중…' : '더보기'}
            </Button>
          </div>
        )}
      </main>
    </div>
  )
}
