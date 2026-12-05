import type { LastWeekMe, WeeklyRankMe } from '@/types/ranking'

/** 닉네임이 없을 때(null) 대신 보이는 문구 */
export const UNKNOWN_NICKNAME = '알 수 없는 사용자'

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const DAY_MS = 24 * 60 * 60 * 1000

/** yyyy-MM-dd → `12/1`. 문자열을 직접 분해해 시간대 이동이 없다. 형식이 틀리면 원문 */
export function shortDate(value: string): string {
  const m = DATE_PATTERN.exec(value)
  return m ? `${Number(m[2])}/${Number(m[3])}` : value
}

/** `12/1~12/7` */
export function weekRangeLabel(weekStart: string, weekEnd: string): string {
  return `${shortDate(weekStart)}~${shortDate(weekEnd)}`
}

/**
 * 마감까지 남은 날 — `N일 남음`, N = ceil((endsAt - now) / 1일).
 * 마지막 날(N ≤ 1, 이미 지난 경우 포함)은 `오늘 마감`. endsAt 파싱 실패면 null
 */
export function remainingLabel(endsAt: string, now: Date): string | null {
  const end = Date.parse(endsAt)
  if (Number.isNaN(end)) return null
  const days = Math.ceil((end - now.getTime()) / DAY_MS)
  return days <= 1 ? '오늘 마감' : `${days}일 남음`
}

/**
 * 기간 줄 `12/1~12/7 · 3일 남음`.
 * now 가 없으면(SSR·첫 렌더) 날짜만 — 시각에 따라 달라지는 문구는 마운트 후에 붙인다
 */
export function periodLine(
  range: { weekStart: string; weekEnd: string; endsAt: string },
  now: Date | null,
): string {
  const dates = weekRangeLabel(range.weekStart, range.weekEnd)
  const remaining = now ? remainingLabel(range.endsAt, now) : null
  return remaining ? `${dates} · ${remaining}` : dates
}

/** 포인트 숫자 (천 단위 쉼표) */
export function formatPoints(points: number): string {
  return points.toLocaleString('ko-KR')
}

/** 내 순위 줄. 이번 주 0P(rank null)면 순위 대신 안내 */
export function myRankLine(me: WeeklyRankMe): string {
  if (me.rank === null) return '이번 주 포인트를 모으면 순위에 올라요'
  return `나 ${me.rank}위 · ${formatPoints(me.points)}P`
}

/** 입상 축하 팝업 본문. 보상 포인트가 0 이면 포인트 부분을 뺀다 */
export function rewardBodyLine(me: LastWeekMe): string {
  const title = `칭호 '주간 ${me.rank}위'를 받았어요`
  return me.rewardPoint > 0
    ? `+${formatPoints(me.rewardPoint)}P와 ${title}`
    : title
}
