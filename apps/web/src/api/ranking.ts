import { authApi } from '@/api/instance/authApi'
import { publicApi } from '@/api/instance/publicApi'
import { getAccessToken } from '@/utils/tokenUtils'
import type { LastWeekWinners, WeeklyRanking } from '@/types/ranking'

/**
 * 이번 주 랭킹 조회.
 * 로그인 상태면 내 순위(me)가 포함되도록 authApi, 비회원은 publicApi 로 조회한다.
 */
export async function fetchWeeklyRanking(): Promise<WeeklyRanking> {
  const client = getAccessToken() ? authApi : publicApi
  const res = await client.get<WeeklyRanking>('/rankings/weekly')
  return res.data
}

/**
 * 지난주 입상자 조회.
 * 로그인 상태면 내 입상 정보(me)가 포함되도록 authApi, 비회원은 publicApi 로 조회한다.
 */
export async function fetchLastWeekWinners(): Promise<LastWeekWinners> {
  const client = getAccessToken() ? authApi : publicApi
  const res = await client.get<LastWeekWinners>('/rankings/weekly/last')
  return res.data
}
