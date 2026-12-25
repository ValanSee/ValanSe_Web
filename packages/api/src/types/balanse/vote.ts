export interface VoteOption {
  id: number
  content: string
}

export interface Vote {
  id: number
  title: string
  content: string | null
  category: string
  member_id: number
  /** 작성자 회원 ID — 차단에 사용 (서버 미배포 시 없음) */
  authorId?: number
  nickname: string
  /** AI 프로필(콘텐츠 시드)이 작성한 투표 */
  isBot: boolean
  /** 내가 삭제할 수 있는 투표인지 (서버 미배포 시 없음) */
  canDelete?: boolean
  member_title: string | null
  created_at: string
  total_vote_count: number
  total_comment_count: number
  options: VoteOption[]
}

export interface VoteListResponse {
  votes: Vote[]
  has_next_page: boolean
  next_cursor: string
}

export type PinType = 'HOT' | 'TRENDING' | 'NONE'
