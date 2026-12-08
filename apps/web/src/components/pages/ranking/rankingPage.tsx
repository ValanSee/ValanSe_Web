'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Header from '@/components/_shared/header'
import { fetchLastWeekWinners, fetchWeeklyRanking } from '@/api/ranking'
import { useGoToLogin } from '@/hooks/utils/useGoToLogin'
import { getAccessToken } from '@/utils/tokenUtils'
import { cn } from '@/lib/utils'
import { DESKTOP_PAGE_COLUMN } from '@/constants/layout'
import type { LastWeekWinners, WeeklyRanking } from '@/types/ranking'
import LastWeekSection from './lastWeekSection'
import MyRankBar, { type MyRankState } from './myRankBar'
import RankingList from './rankingList'
import { periodLine } from './rankingCopy'

/** 다시 보이게 됐을 때(앱 복귀·탭 전환) 이 시간보다 오래된 데이터면 다시 조회 (서버 캐시와 같은 60초) */
const STALE_MS = 60_000

const TITLE = '이번 주 랭킹'

interface ViewProps {
  ranking: WeeklyRanking
  /** 지난주 입상자. 없거나(조회 실패) 정산 전이면 영역 숨김 */
  lastWeek: LastWeekWinners | null
  myRank: MyRankState
  /** 남은 날 계산 기준 시각. null(SSR·첫 렌더)이면 날짜만 */
  now: Date | null
  onLogin: () => void
}

/** 랭킹 본문 (데이터 없이 그리기만 — 스토리에서도 쓴다) */
export function RankingView({
  ranking,
  lastWeek,
  myRank,
  now,
  onLogin,
}: ViewProps) {
  const myRankInTop = myRank.kind === 'member' ? myRank.me.rank : null

  return (
    <div className="flex flex-1 flex-col gap-4">
      <p className="typo-body-c-02 tabular-nums text-brand-gray-100">
        {periodLine(ranking, now)}
      </p>
      <LastWeekSection winners={lastWeek?.winners ?? []} />
      <RankingList top={ranking.top} myRank={myRankInTop} />
      <MyRankBar state={myRank} onLogin={onLogin} />
    </div>
  )
}

const BLOCK = 'animate-pulse rounded-xl bg-brand-gray-50'

/** 첫 조회 중 자리 (기간 줄 + 목록 6줄) */
function RankingSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden>
      <div className={`${BLOCK} h-4 w-28`} />
      <div className="flex flex-col gap-1">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className={`${BLOCK} h-12`} />
        ))}
      </div>
    </div>
  )
}

interface Props {
  /** ISR 로 받은 비로그인 기준 랭킹. null 이면 서버 조회 실패 → 클라이언트에서 조회 */
  initialRanking: WeeklyRanking | null
  /** 지난주 입상자. null 이면 서버 조회 실패 → 클라이언트에서 한 번 더 조회 */
  initialLastWeek: LastWeekWinners | null
}

/**
 * 주간 포인트 랭킹 화면 (SCR-RANKING-001).
 * SSR·첫 렌더는 비로그인 기준(내 순위 자리는 스켈레톤)이라 hydration 이 어긋나지 않는다.
 * 마운트 후 토큰이 있으면 로그인 기준으로 다시 조회해 내 순위를 채우고, 없으면 로그인 유도를 보인다.
 */
export default function RankingPage({
  initialRanking,
  initialLastWeek,
}: Props) {
  const [ranking, setRanking] = useState(initialRanking)
  const [lastWeek, setLastWeek] = useState(initialLastWeek)
  const [loadFailed, setLoadFailed] = useState(false)
  const [myRank, setMyRank] = useState<MyRankState>({ kind: 'pending' })
  const [now, setNow] = useState<Date | null>(null)
  const goToLogin = useGoToLogin()
  // 마지막으로 조회를 시작한 시각 — 오래됐을 때만 다시 조회 (실패해도 그대로 둬 재시도 간격도 같은 60초)
  const loadedAtRef = useRef(0)
  // 조회 중이면 true. 복귀 때 visibilitychange·focus 가 거의 함께 와도 요청은 한 번
  const inFlightRef = useRef(false)
  // 가장 최근에 시작한 조회 번호. 늦게 도착한 이전 조회 결과는 버린다
  const requestSeqRef = useRef(0)
  const rankingRef = useRef(initialRanking)

  const load = useCallback(async () => {
    if (inFlightRef.current) return
    inFlightRef.current = true
    loadedAtRef.current = Date.now()
    const seq = ++requestSeqRef.current
    const loggedIn = Boolean(getAccessToken())
    setLoadFailed(false)
    try {
      const next = await fetchWeeklyRanking()
      if (seq !== requestSeqRef.current) return
      rankingRef.current = next
      setRanking(next)
      if (!loggedIn) setMyRank({ kind: 'guest' })
      else if (next.me) setMyRank({ kind: 'member', me: next.me })
      else setMyRank({ kind: 'hidden' })
    } catch (e) {
      if (seq !== requestSeqRef.current) return
      console.error('주간 랭킹 조회 실패', e)
      // 이미 그린 목록이 있으면 그대로 두고, 내 순위도 전에 받은 게 있으면 유지한다
      setLoadFailed(true)
      if (!loggedIn) setMyRank({ kind: 'guest' })
      else
        setMyRank((prev) =>
          prev.kind === 'member' ? prev : { kind: 'hidden' },
        )
    } finally {
      inFlightRef.current = false
      if (seq === requestSeqRef.current) setNow(new Date())
    }
  }, [])

  // 시각·토큰은 마운트 후에만 읽는다 (SSR 과 첫 렌더를 같게)
  useEffect(() => {
    setNow(new Date())
    const loggedIn = Boolean(getAccessToken())
    if (loggedIn || !initialRanking) {
      void load()
    } else {
      // 비로그인은 ISR 데이터 그대로 쓰고 로그인 유도만 보인다
      loadedAtRef.current = Date.now()
      setMyRank({ kind: 'guest' })
    }
    if (!initialLastWeek) {
      // 지난주 영역은 부가 정보라 실패하면 숨기기만 한다
      fetchLastWeekWinners()
        .then(setLastWeek)
        .catch(() => setLastWeek(null))
    }
  }, [initialRanking, initialLastWeek, load])

  // 앱 복귀·탭 전환 때 남은 날을 다시 계산하고, 오래됐거나 주가 바뀌었으면 다시 조회
  useEffect(() => {
    const refreshIfStale = () => {
      if (document.visibilityState === 'hidden') return
      const current = new Date()
      setNow(current)
      const endsAt = rankingRef.current
        ? Date.parse(rankingRef.current.endsAt)
        : NaN
      // 주가 바뀐 뒤 아직 조회하지 않았으면 바로, 그 외엔 60초가 지났을 때만
      const weekOver =
        !Number.isNaN(endsAt) &&
        current.getTime() >= endsAt &&
        loadedAtRef.current < endsAt
      if (weekOver || current.getTime() - loadedAtRef.current > STALE_MS) {
        void load()
      }
    }
    document.addEventListener('visibilitychange', refreshIfStale)
    window.addEventListener('focus', refreshIfStale)
    return () => {
      document.removeEventListener('visibilitychange', refreshIfStale)
      window.removeEventListener('focus', refreshIfStale)
    }
  }, [load])

  const header = (
    // PC 는 상단 GNB 가 있어 모바일 뒤로가기 헤더 대신 본문 제목을 보인다
    <Header className="lg:hidden" titleAs="p" title={TITLE} showBackButton />
  )

  const errorState = (
    <div className="flex flex-col items-center gap-3 py-20 text-center">
      <p className="typo-body-b-01 text-brand-gray-100">
        랭킹을 불러오지 못했어요
      </p>
      <button
        type="button"
        onClick={() => void load()}
        className="typo-title-04 rounded-xl bg-primary px-5 py-2.5 text-primary-foreground"
      >
        다시 시도
      </button>
    </div>
  )

  let body: React.ReactNode
  if (ranking) {
    body = (
      <RankingView
        ranking={ranking}
        lastWeek={lastWeek}
        myRank={myRank}
        now={now}
        onLogin={() => goToLogin('/ranking')}
      />
    )
  } else if (loadFailed) {
    body = errorState
  } else {
    body = <RankingSkeleton />
  }

  return (
    <div
      className={cn(
        'flex min-h-screen flex-col bg-card lg:bg-transparent',
        DESKTOP_PAGE_COLUMN,
      )}
    >
      {header}
      <main className="flex flex-1 flex-col gap-3 px-4 pt-2 lg:mt-ds-8 lg:gap-ds-4 lg:rounded-2xl lg:bg-card lg:p-ds-6 lg:shadow-[0_0_4px_rgba(0,0,0,0.06)]">
        <h1 className="typo-heading-04 sr-only text-foreground lg:not-sr-only">
          {TITLE}
        </h1>
        {body}
      </main>
    </div>
  )
}
