import { authApi } from '../client'
import { anonHeaders } from '../utils/anonId'

export interface PollOption {
  optionId: number
  content: string
  imageUrl: string | null
  voteCount: number
  label: string
}

/** GET /votes/{id} */
export interface PollDetail {
  voteId: number
  title: string
  content: string | null
  category: string
  creatorNickname: string
  /** 작성자 회원 ID — 차단에 사용 (서버 미배포 시 없음) */
  authorId?: number | null
  /** AI 프로필(콘텐츠 시드)이 작성한 투표 (서버 미배포 시 없음) */
  isBot?: boolean
  creatorTitle: string | null
  createdAt: string
  totalVoteCount: number
  options: PollOption[]
  hasVoted: boolean
  votedOptionLabel: string | null
}

/**
 * 투표 상세 조회. 토큰 없이도 200 이고,
 * 로그인 상태면 토큰으로 · 비회원이면 X-Anon-Id 로 내 투표 여부(hasVoted)가 채워진다.
 */
export async function fetchPollDetail(
  id: number | string,
): Promise<PollDetail> {
  const res = await authApi.get<PollDetail>(`/votes/${id}`, {
    headers: anonHeaders(),
  })
  return res.data
}
