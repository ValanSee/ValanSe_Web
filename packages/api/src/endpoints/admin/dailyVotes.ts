import { authApi as api } from '../../client'
import type {
  DailyVoteAdminItem,
  VotePreview,
} from '../../types/admin/dailyVote'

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
