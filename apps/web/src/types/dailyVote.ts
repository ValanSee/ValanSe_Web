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

/** 연속 참여 보상 종류 (서버 StreakRewardKind 중 오늘의 밸런스 계열) */
export type DailyVoteStreakKind =
  | 'DAILY_VOTE_3'
  | 'DAILY_VOTE_7'
  | 'DAILY_VOTE_30'
  // forward-compat: 새 kind가 추가되어도 컴파일 에러가 나지 않도록 string fallback
  | (string & {})

/** 다음 연속 보상 단계 (3 → 7 → 30). 칭호가 없는 단계면 titleName 은 null */
export type DailyVoteStreakNext = {
  day: number
  point: number
  titleName: string | null
}

/** 이번 참여로 받은 연속 보상. 자격이 없으면 point 0, 새 칭호가 없으면 titleName null */
export type DailyVoteStreakReward = {
  kind: DailyVoteStreakKind
  point: number
  titleName: string | null
}

/** 오늘의 밸런스 연속 참여 현황. next 가 null 이면 모든 단계 달성 */
export type DailyVoteStreak = {
  current: number
  participatedToday: boolean
  next: DailyVoteStreakNext | null
  rewarded: DailyVoteStreakReward[]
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
  /** 로그인 회원의 연속 참여 현황 (비로그인이면 null) */
  myStreak?: DailyVoteStreak | null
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
  /** 연속 참여 현황 (이번 요청에서 받은 보상은 rewarded) */
  streak?: DailyVoteStreak | null
}
