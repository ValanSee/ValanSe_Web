// GET /votes 목록 타입은 웹과 같은 응답이라 balanse/vote 를 단일 출처로 쓴다
export type { Vote, VoteListResponse, VoteOption } from '../balanse/vote'

/** 관리자 고정 타입 (서버 pin_type enum 은 TRENDING 하나, NONE 은 해제) */
export type PinType = 'TRENDING' | 'NONE'

export interface PinnedVote {
  voteId: number
  title: string
  content: string | null
  category: string
  totalParticipants: number
  createdBy: string
  creatorTitle: string | null
  createdAt: string
  pinType: PinType
}

export interface VoteComment {
  commentId: number
  voteId: number
  nickname: string
  /** AI 프로필(콘텐츠 시드)이 작성한 댓글 */
  isBot: boolean
  commentCreatedAt: string
  content: string
  likeCount: number
  replyCount: number
  deletedAt: string | null
  voteOptionLabel: string | null
}

export interface PagedCommentResponse {
  comments: VoteComment[]
  page: number
  size: number
  hasNext: boolean
}

/** 관리자 댓글 검수 목록 항목 — 부모 댓글과 대댓글이 한 목록에 섞여 온다 */
export interface AdminComment {
  commentId: number
  content: string
  nickname: string
  isBot: boolean
  createdAt: string
  isReply: boolean
  parentCommentId: number | null
  voteId: number
  voteTitle: string
}

export interface PagedAdminCommentResponse {
  comments: AdminComment[]
  page: number
  size: number
  hasNext: boolean
}
