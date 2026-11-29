/** 서버 DailyVoteAdminItem — aCount/bCount 는 정산 전 null */
export type DailyVoteAdminItem = {
  date: string
  voteId: number
  question: string
  source: 'RESERVED' | 'AUTO'
  settled: boolean
  aCount: number | null
  bCount: number | null
}

/** 예약 모달 미리보기용 (GET /votes/{id} 에서 필요한 필드만) */
export type VotePreview = {
  voteId: number
  title: string
  options: { optionId: number; content: string }[]
}
