import { api } from './api'
import type { DailyVoteAdminItem, VotePreview } from '@/types/dailyVote'

export async function fetchAdminDailyVotes(
  from: string,
  to: string,
): Promise<DailyVoteAdminItem[]> {
  const res = await api.get<DailyVoteAdminItem[]>('/admin/daily-votes', {
    params: { from, to },
  })
  return res.data
}

export async function reserveDailyVote(date: string, voteId: number) {
  await api.put(`/admin/daily-votes/${date}`, { voteId })
}

export async function cancelDailyVote(date: string) {
  await api.delete(`/admin/daily-votes/${date}`)
}

export async function fetchVotePreview(voteId: number): Promise<VotePreview> {
  const res = await api.get<VotePreview>(`/votes/${voteId}`)
  return res.data
}

/** 오늘 날짜(KST) yyyy-MM-dd — 브라우저 로컬 날짜가 아니라 한국 기준 */
export function todayKst(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(
    new Date(),
  )
}

/** yyyy-MM-dd 에 일수를 더한다 (UTC 로 계산해 타임존 이동 없음) */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

/** yyyy-MM-dd → `2026-11-26 (수)` 형태 라벨 (요일은 날짜 부분으로 계산) */
export function dateLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return `${date} (${WEEKDAYS[day]})`
}
