import { authApi } from '@/api/instance/authApi'
import { publicApi } from '@/api/instance/publicApi'
import { getAccessToken } from '@/utils/tokenUtils'
import type { DailyVoteList, DailyVoteToday } from '@/types/dailyVote'

/**
 * 오늘의 밸런스 조회. 204(오늘 게임 없음)면 null.
 * 로그인 상태면 내 참여 정보(my)가 포함되도록 authApi, 비회원은 publicApi 로 조회한다.
 */
export async function fetchDailyToday(): Promise<DailyVoteToday | null> {
  const client = getAccessToken() ? authApi : publicApi
  const res = await client.get<DailyVoteToday | ''>('/daily-votes/today')
  if (res.status === 204 || !res.data) return null
  return res.data
}

/** 지난 오늘의 밸런스 목록 (커서 = 날짜) */
export async function fetchDailyVotes(
  cursor?: string,
  size = 20,
): Promise<DailyVoteList> {
  const res = await publicApi.get<DailyVoteList>('/daily-votes', {
    params: { cursor, size },
  })
  return res.data
}
