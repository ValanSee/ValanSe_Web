import { CreateVoteData, MineVoteItem } from '@/types/api/votes'
import { MAX_PAGE_SIZE, unwrapList } from '@/utils/pagedResponse'
import { recordVoteForReview } from '@/utils/storeReview'
import { authApi } from './instance/authApi'

export interface VoteOption {
  optionId: number
  content: string
  vote_count: number
}

import type { DailyVoteStatus } from '@/types/dailyVote'

// 투표 API 응답 타입
export interface VoteResponse {
  totalVoteCount: number
  voteOptionId: number
  voteOptionCount: number
  voted: boolean
  /** 오늘의 밸런스 투표일 때만 값이 있음 (일반 투표는 null/없음) */
  daily?: DailyVoteStatus | null
}

// 투표/취소/재투표 API
export const voteOption = async (
  voteId: number | string,
  voteOptionId: number,
): Promise<VoteResponse> => {
  try {
    const response = await authApi.post<VoteResponse>(
      `/votes/${voteId}/vote-options/${voteOptionId}`,
    )
    // 취소(voted=false)는 세지 않는다. 모든 투표 화면이 이 함수를 거치므로 여기서 한 번만 센다
    if (response.data.voted) recordVoteForReview()
    return response.data
  } catch (error) {
    throw error
  }
}

// 비회원 투표 (X-Anon-Id 헤더). 응답은 회원 투표와 동일
export const voteOptionAnonymous = async (
  voteId: number | string,
  voteOptionId: number,
  anonId: string,
): Promise<VoteResponse> => {
  const response = await authApi.post<VoteResponse>(
    `/votes/${voteId}/vote-options/${voteOptionId}/anonymous`,
    undefined,
    { headers: { 'X-Anon-Id': anonId } },
  )
  if (response.data.voted) recordVoteForReview()
  return response.data
}

// 로그인 직후 비회원 투표를 계정으로 합친다
export const claimAnonymousVotes = async (
  anonId: string,
): Promise<{ claimed: number; merged: number; dropped: number }> => {
  const response = await authApi.post<{
    claimed: number
    merged: number
    dropped: number
  }>('/votes/anonymous/claim', undefined, {
    headers: { 'X-Anon-Id': anonId },
  })
  return response.data
}

// 선택지 이미지 파트 이름 규칙(백엔드 imageKey와 매칭): option-a-image, option-b-image ...
const optionImageKey = (index: number) =>
  `option-${String.fromCharCode(97 + index)}-image`

export const createVote = async (voteData: CreateVoteData) => {
  try {
    // 선택지별로 이미지 유무에 따라 imageKey를 부여하고, 같은 이름의 파일 파트를 첨부한다.
    const options = voteData.options.map((option, index) => ({
      option,
      imageKey: option.imageFile ? optionImageKey(index) : undefined,
    }))

    const requestPayload = {
      title: voteData.title,
      ...(voteData.content ? { content: voteData.content } : {}),
      category: voteData.category,
      options: options.map(({ option, imageKey }) => ({
        content: option.content,
        ...(imageKey ? { imageKey } : {}),
      })),
    }

    const formData = new FormData()
    formData.append('request', JSON.stringify(requestPayload))
    options.forEach(({ option, imageKey }) => {
      if (imageKey && option.imageFile) {
        formData.append(imageKey, option.imageFile)
      }
    })

    const response = await authApi.post('/votes', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return response.data.voteId
  } catch (error) {
    throw error
  }
}

export const fetchMineVotesCreated = async (
  category?: string,
  sort: string = 'latest',
) => {
  try {
    const params = new URLSearchParams()

    if (category) {
      params.append('category', category)
    }
    params.append('sort', sort)
    // 페이지네이션 UI가 없으므로 한 번에 최대치까지 받아 기존 동작을 유지한다.
    params.append('size', String(MAX_PAGE_SIZE))

    const response = await authApi.get(
      `/votes/mine/created?${params.toString()}`,
    )
    return unwrapList<MineVoteItem>(response.data, 'votes')
  } catch (error) {
    throw error
  }
}

export const fetchMineVotesVoted = async (
  category?: string,
  sort: string = 'latest',
) => {
  try {
    const params = new URLSearchParams()

    if (category) {
      params.append('category', category)
    }
    params.append('sort', sort)
    // 페이지네이션 UI가 없으므로 한 번에 최대치까지 받아 기존 동작을 유지한다.
    params.append('size', String(MAX_PAGE_SIZE))

    const response = await authApi.get(
      `/votes/mine/voted?${params.toString()}`,
    )
    return unwrapList<MineVoteItem>(response.data, 'votes')
  } catch (error) {
    throw error
  }
}

// 투표 삭제 API
export const deleteVote = async (voteId: number) => {
  try {
    await authApi.delete(`/votes/${voteId}`)
  } catch (error) {
    throw error
  }
}
