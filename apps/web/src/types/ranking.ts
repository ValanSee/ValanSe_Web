/** 이번 주 랭킹의 한 줄 */
export type WeeklyRankEntry = {
  rank: number
  nickname: string | null
  /** 대표 칭호 (없으면 null) */
  titleName: string | null
  points: number
}

/** 내 이번 주 순위. rank 가 null 이면 이번 주 0P */
export type WeeklyRankMe = {
  rank: number | null
  points: number
}

/** GET /rankings/weekly 응답 */
export type WeeklyRanking = {
  /** 주 시작일 (월요일, yyyy-MM-dd) */
  weekStart: string
  /** 주 종료일 (일요일, yyyy-MM-dd) */
  weekEnd: string
  /** 마감 시각 (ISO, +09:00) */
  endsAt: string
  top: WeeklyRankEntry[]
  /** 비로그인이면 null */
  me: WeeklyRankMe | null
}

/** 지난주 입상자 */
export type LastWeekWinner = {
  rank: number
  nickname: string | null
  points: number
  /** 지급된 보상 포인트 */
  rewardPoint: number
}

/** 내 지난주 입상 정보 */
export type LastWeekMe = {
  rank: number
  points: number
  /** 지급된 보상 포인트 (0 일 수 있음) */
  rewardPoint: number
}

/** GET /rankings/weekly/last 응답. 정산 전이면 winners 는 빈 배열 */
export type LastWeekWinners = {
  weekStart: string
  winners: LastWeekWinner[]
  /** 내가 지난주 입상자일 때만. 비로그인·비입상·정산 전이면 null */
  me: LastWeekMe | null
}
