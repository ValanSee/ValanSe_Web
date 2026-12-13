import { serverGetJson } from '@/api/instance/serverFetch'
import type { VoteListResponse } from '@/types/balanse/vote'
import type {
  DailyVoteList,
  DailyVoteSummary,
  DailyVoteToday,
} from '@/types/dailyVote'
import type { LastWeekWinners, WeeklyRanking } from '@/types/ranking'
import type { TrendingVotesResponse } from './trendingVoteApi'

/** SSR 용 투표 목록 (비로그인). 실패 시 null → 클라이언트 조회로 대체 */
export async function fetchVotesForServer({
  category = 'ALL',
  sort = 'latest',
  size,
  cursor,
}: {
  category?: string
  sort?: 'latest' | 'popular'
  size: number
  cursor?: string
}): Promise<VoteListResponse | null> {
  const result = await serverGetJson<VoteListResponse>('/votes', {
    category,
    sort,
    size,
    cursor,
  })
  return result.status === 'ok' ? result.data : null
}

/** SSR 용 기간별 인기 급상승 (비로그인). 실패 시 null */
export async function fetchTrendingVotesForServer(
  days: number,
): Promise<TrendingVotesResponse | null> {
  const result = await serverGetJson<TrendingVotesResponse>('/votes/trending', {
    days,
  })
  return result.status === 'ok' ? result.data : null
}

/** SSR 용 오늘의 밸런스. null = 오늘 게임 없음(204), undefined = 조회 실패 */
export async function fetchDailyTodayForServer(): Promise<
  DailyVoteToday | null | undefined
> {
  const result = await serverGetJson<DailyVoteToday>('/daily-votes/today')
  if (result.status === 'ok') return result.data
  if (result.status === 'not-found') return null
  return undefined
}

/** SSR 용 지난 오늘의 밸런스 목록. 실패 시 null */
export async function fetchDailyVotesForServer(
  cursor?: string,
): Promise<DailyVoteList | null> {
  const result = await serverGetJson<DailyVoteList>('/daily-votes', {
    cursor,
    size: 20,
  })
  return result.status === 'ok' ? result.data : null
}

/**
 * SSR 용 날짜별 오늘의 밸런스 요약. 없음·미래 날짜면 null.
 * 조회 실패는 throw — 404 로 접어 ISR 에 1시간 캐시되지 않게 한다
 * (첫 렌더는 500, 재생성 중 실패면 이전 페이지 유지)
 */
export async function fetchDailyVoteByDateForServer(
  date: string,
): Promise<DailyVoteSummary | null> {
  const result = await serverGetJson<DailyVoteSummary>(`/daily-votes/${date}`)
  if (result.status === 'ok') return result.data
  if (result.status === 'not-found') return null
  throw new Error(`[today] /daily-votes/${date} 조회 실패`)
}

/** SSR 용 이번 주 랭킹 (비로그인, 내 순위 제외). 실패 시 null */
export async function getWeeklyRankingServer(): Promise<WeeklyRanking | null> {
  const result = await serverGetJson<WeeklyRanking>(
    '/rankings/weekly',
    undefined,
    {
      revalidate: 60,
    },
  )
  return result.status === 'ok' ? result.data : null
}

/** SSR 용 지난주 입상자. 실패 시 null */
export async function getLastWeekWinnersServer(): Promise<LastWeekWinners | null> {
  const result = await serverGetJson<LastWeekWinners>(
    '/rankings/weekly/last',
    undefined,
    { revalidate: 60 },
  )
  return result.status === 'ok' ? result.data : null
}
