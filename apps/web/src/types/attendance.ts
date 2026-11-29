/** 출석 보너스 종류 (서버 StreakRewardKind 중 출석 계열) */
export type AttendanceBonusKind =
  | 'ATTENDANCE_WEEK'
  | 'ATTENDANCE_MONTH'
  // forward-compat: 새 kind가 추가되어도 컴파일 에러가 나지 않도록 string fallback
  | (string & {})

/** 출석 보너스 한 건. 자격이 없는 회원은 point 0 일 수 있다 (UI 에서 숨김 판단) */
export type AttendanceBonus = {
  kind: AttendanceBonusKind
  point: number
}

/** POST /attendance 응답에서만 채워지는 이번 출석 보상 */
export type AttendanceReward = {
  /** 이번 출석으로 받은 총 포인트 */
  point: number
  bonuses: AttendanceBonus[]
}

/** 다음 주간 보너스 (연속 7일 배수) */
export type AttendanceNextBonus = {
  day: number
  point: number
}

/** GET /attendance/me, POST /attendance 응답 */
export type AttendanceStatus = {
  attendedToday: boolean
  currentStreak: number
  nextBonus: AttendanceNextBonus | null
  monthPerfectPossible: boolean
  /** 출석한 날짜 yyyy-MM-dd (내림차순) */
  days: string[]
  /** POST 에서만 채워지고 GET 이나 이미 출석한 POST 에서는 null */
  reward: AttendanceReward | null
}
