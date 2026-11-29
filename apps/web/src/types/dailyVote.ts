/** 오늘의 밸런스 선택지 */
export type DailyVoteOption = {
  id: number
  label: 'A' | 'B'
  content: string
}

/** 내 참여 정보 (비로그인·미참여면 null 이거나 없음) */
export type DailyVoteMy = {
  firstOptionId: number | null
  currentOptionId: number | null
  participationPoint: number
}

/** 하루치 요약. 정산 전이면 aCount/bCount/winner 는 null */
export type DailyVoteSummary = {
  date: string
  voteId: number | null
  question: string
  optionA: string
  optionB: string
  aCount: number | null
  bCount: number | null
  winner: 'A' | 'B' | 'TIE' | 'NONE' | null
  myBonusPoint?: number | null
}

/** GET /daily-votes/today 응답 */
export type DailyVoteToday = {
  date: string
  /** 마감 시각 (ISO, +09:00) */
  endsAt: string
  voteId: number
  question: string
  options: DailyVoteOption[]
  todayACount: number
  todayBCount: number
  authorId?: number | null
  authorBlockedByMe?: boolean | null
  my?: DailyVoteMy | null
  yesterday?: DailyVoteSummary | null
}

/** GET /daily-votes 응답 */
export type DailyVoteList = {
  items: DailyVoteSummary[]
  nextCursor: string | null
}

/** 투표 응답의 daily 필드 (서버 VoteCancleResponseDto.daily) */
export type DailyVoteStatus = {
  reward: { point: number; alreadyRewarded: boolean }
  todayTally: { aCount: number; bCount: number }
}
