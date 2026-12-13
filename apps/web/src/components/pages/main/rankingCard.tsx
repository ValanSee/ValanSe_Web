'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Icon } from '@/components/ui/icon'
import { Chip } from '@/components/ui/chip'
import { fetchWeeklyRanking } from '@/api/ranking'
import RankBadge from '@/components/pages/ranking/rankBadge'
import {
  formatPoints,
  myRankLine,
  periodLine,
  UNKNOWN_NICKNAME,
} from '@/components/pages/ranking/rankingCopy'
import type { WeeklyRanking } from '@/types/ranking'

const SHELL = 'flex flex-col gap-1 rounded-2xl bg-brand-gray-50 px-4 py-3'
/** 줄 높이를 고정해 스켈레톤 → 실제 카드로 바뀔 때 높이가 변하지 않게 한다 */
const HEADER_ROW = 'flex h-6 items-center justify-between'
const PERIOD_ROW = 'typo-body-c-02 h-5 tabular-nums text-brand-gray-100'
const ENTRY_ROW = 'flex h-7 items-center gap-3'
const MY_ROW = 'h-5 truncate'
const BLOCK = 'animate-pulse rounded-md bg-brand-gray-75'
const TOP_COUNT = 3

interface ViewProps {
  /** null = 조회 중 (고정 높이 스켈레톤) */
  ranking: WeeklyRanking | null
  /** 조회 전에는 내 순위 줄 유무를 몰라 로그인 여부로 스켈레톤 높이를 맞춘다 */
  isLoggedIn: boolean
  /** 남은 날 계산 기준 시각. null 이면 날짜만 */
  now: Date | null
}

/** 홈 이번 주 랭킹 카드 본문 (데이터 없이 그리기만 — 스토리에서도 쓴다) */
export function RankingCardView({ ranking, isLoggedIn, now }: ViewProps) {
  if (!ranking) {
    return (
      <div className={SHELL} aria-hidden>
        <div className={HEADER_ROW}>
          <div className={`${BLOCK} h-4 w-20`} />
        </div>
        <div className={`${PERIOD_ROW} flex items-center`}>
          <div className={`${BLOCK} h-3 w-28`} />
        </div>
        {Array.from({ length: TOP_COUNT }, (_, i) => (
          <div key={i} className={ENTRY_ROW}>
            <div className={`${BLOCK} h-5 w-5 rounded-full`} />
            <div className={`${BLOCK} h-4 flex-1`} />
          </div>
        ))}
        {isLoggedIn && (
          <div className={`${MY_ROW} flex items-center`}>
            <div className={`${BLOCK} h-4 w-32`} />
          </div>
        )}
      </div>
    )
  }

  return (
    <section aria-label="이번 주 랭킹" className={SHELL}>
      <div className={HEADER_ROW}>
        <h3 className="typo-label-01 text-muted-foreground">이번 주 랭킹</h3>
        <Link
          href="/ranking"
          className="typo-label-02 flex items-center gap-0.5 text-brand-gray-200"
        >
          더보기
          <Icon icon="icon-park-outline:right" width={16} aria-hidden />
        </Link>
      </div>
      <p className={PERIOD_ROW}>{periodLine(ranking, now)}</p>
      <ol className="flex flex-col gap-1">
        {ranking.top.slice(0, TOP_COUNT).map((entry) => (
          <li key={entry.rank} className={ENTRY_ROW}>
            <RankBadge rank={entry.rank} size="s" />
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <span className="typo-title-04 truncate text-foreground">
                {entry.nickname ?? UNKNOWN_NICKNAME}
              </span>
              {/* 칭호 없으면(null) 숨김 */}
              {entry.titleName && (
                <Chip
                  size="s"
                  status="secondary"
                  className="max-w-[40%] shrink-0"
                >
                  <span className="truncate">{entry.titleName}</span>
                </Chip>
              )}
            </div>
            <span className="typo-title-04 shrink-0 tabular-nums text-foreground">
              {formatPoints(entry.points)}P
            </span>
          </li>
        ))}
      </ol>
      {/* 비로그인(me null)은 내 순위 줄 없음 */}
      {ranking.me && (
        <p
          className={`${MY_ROW} ${
            ranking.me.rank !== null
              ? 'typo-label-01 text-primary'
              : 'typo-body-c-02 text-primary'
          }`}
        >
          {myRankLine(ranking.me)}
        </p>
      )}
    </section>
  )
}

interface Props {
  isLoggedIn: boolean
}

/**
 * 홈 운세 카드 아래 이번 주 랭킹 카드.
 * 마운트 후 한 번만 조회한다(SSR 호출 없음, 포커스 재조회 없음).
 * 조회 실패나 빈 순위면 카드를 통째로 그리지 않는다.
 */
export default function RankingCard({ isLoggedIn }: Props) {
  const [ranking, setRanking] = useState<WeeklyRanking | null>(null)
  const [failed, setFailed] = useState(false)
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchWeeklyRanking()
      .then((res) => {
        if (cancelled) return
        setNow(new Date())
        setRanking(res)
      })
      .catch((e) => {
        console.error('주간 랭킹 조회 실패', e)
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (failed || (ranking && ranking.top.length === 0)) return null

  return <RankingCardView ranking={ranking} isLoggedIn={isLoggedIn} now={now} />
}
