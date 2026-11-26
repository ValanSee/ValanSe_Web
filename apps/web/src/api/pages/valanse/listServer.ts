import { serverGetJson } from '@/api/instance/serverFetch'
import type { VoteListResponse } from '@/types/balanse/vote'
import type {
  DailyVoteList,
  DailyVoteSummary,
  DailyVoteToday,
} from '@/types/dailyVote'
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

/** SSR 용 날짜별 오늘의 밸런스 요약. 없음/미래/실패 시 null */
export async function fetchDailyVoteByDateForServer(
  date: string,
): Promise<DailyVoteSummary | null> {
  const result = await serverGetJson<DailyVoteSummary>(`/daily-votes/${date}`)
  return result.status === 'ok' ? result.data : null
}
