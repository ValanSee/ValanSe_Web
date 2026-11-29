import type {
  AttendanceBonus,
  AttendanceReward,
  AttendanceStatus,
} from '@/types/attendance'
import {
  addDaysToDate,
  kstTodayString,
} from '@/components/pages/today/todayDate'

/** 출석 완료 캐시 키 접두사 — 홈 출석 점(useAttendedToday)과 같은 키를 쓴다 */
export const ATTENDANCE_CACHE_PREFIX = 'attendance:'

/** `attendance:{yyyy-MM-dd KST}` */
export function attendanceCacheKey(date: string): string {
  return `${ATTENDANCE_CACHE_PREFIX}${date}`
}

/** 출석 완료를 알리는 window 이벤트 — GNB 처럼 계속 살아 있는 구독자가 점을 바로 끈다 */
export const ATTENDED_EVENT = 'valanse:attended'

/**
 * 그날 출석 완료를 sessionStorage 에 남기고 이벤트로 알린다
 * (사파리 비공개 모드 등 저장 실패는 무시)
 */
export function markAttendedToday(date: string): void {
  try {
    sessionStorage.setItem(attendanceCacheKey(date), '1')
  } catch {
    // 저장 못 해도 화면 동작에는 영향 없음
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ATTENDED_EVENT, { detail: date }))
  }
}

/**
 * 출석 기준 "오늘"(KST). 서버가 준 가장 최근 출석일과 기기 KST 날짜 중 늦은 쪽을 쓴다.
 * 자정 직후 서버가 이미 다음 날로 출석을 기록했으면 서버 날짜가 이긴다.
 */
export function attendanceToday(status: AttendanceStatus, now?: Date): string {
  const client = kstTodayString(now)
  const latest = status.days[0]
  return latest && latest > client ? latest : client
}

/**
 * 다음 주간 보너스를 받는 날짜. 오늘 미출석이면 연속 일수는 어제까지라 오늘 출석이 +1일째가 된다.
 * nextBonus 가 없으면 undefined
 */
export function nextBonusDate(
  status: AttendanceStatus,
  today: string,
): string | undefined {
  if (!status.nextBonus) return undefined
  const remaining =
    status.nextBonus.day - status.currentStreak - (status.attendedToday ? 0 : 1)
  return addDaysToDate(today, Math.max(remaining, 0))
}

/** 진행 막대 비율(0~100) — 현재 연속 일수 / 다음 보너스 일수 */
export function streakProgress(status: AttendanceStatus): number {
  const target = status.nextBonus?.day
  if (!target) return 100
  return Math.min(100, Math.round((status.currentStreak / target) * 100))
}

/** 히어로 큰 숫자 */
export function streakHeadline(streak: number): string {
  return `${streak}일째`
}

/** 보상 안내 (고정) */
export const REWARD_GUIDE = ['1일 +1P', '7일 +5P', '한 달 +20P'] as const

/**
 * 출석 기본 포인트. 서버 reward.point 는 보너스까지 더한 합계라 보너스를 빼서
 * 포인트 내역(출석 1P + 보너스)과 같은 단위로 보여 준다
 */
export function baseAttendancePoint(reward: AttendanceReward): number {
  const bonusTotal = reward.bonuses.reduce((sum, b) => sum + b.point, 0)
  return Math.max(reward.point - bonusTotal, 0)
}

/** 이번 출석 기본 보상 줄 — 0P(자격 없음)면 null */
export function rewardLine(point: number): string | null {
  return point > 0 ? `+${point}P 출석 완료` : null
}

/** 보너스 칩 문구 — 0P(자격 없음)·모르는 kind 면 null */
export function bonusLine(
  bonus: AttendanceBonus,
  streak: number,
): string | null {
  if (bonus.point <= 0) return null
  switch (bonus.kind) {
    case 'ATTENDANCE_WEEK':
      return `${streak}일 연속 보너스 +${bonus.point}P`
    case 'ATTENDANCE_MONTH':
      return `한 달 개근 +${bonus.point}P`
    default:
      return null
  }
}

/** 오늘의 밸런스 연속 참여 — 0 이하면 표시하지 않는다 */
export function dailyStreakLabel(
  current: number | null | undefined,
): string | null {
  return current && current > 0 ? `${current}일 연속` : null
}
