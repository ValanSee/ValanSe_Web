const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

/** yyyy-MM-dd 형식이면서 실제로 존재하는 날짜인지 */
export function isValidDateParam(value: string): boolean {
  const m = DATE_PATTERN.exec(value)
  if (!m) return false
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(Date.UTC(y, mo - 1, d))
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === mo - 1 &&
    date.getUTCDate() === d
  )
}

/**
 * yyyy-MM-dd → `11월 25일 (화)`. 문자열을 직접 분해해 시간대 이동이 없다.
 * 형식이 틀리면 원문을 그대로 돌려준다.
 */
export function formatTodayDate(value: string, withWeekday = true): string {
  const m = DATE_PATTERN.exec(value)
  if (!m) return value
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const base = `${mo}월 ${d}일`
  if (!withWeekday) return base
  const weekday = WEEKDAYS[new Date(Date.UTC(y, mo - 1, d)).getUTCDay()]
  return `${base} (${weekday})`
}

/**
 * yyyy-MM-dd 에 n일을 더한 yyyy-MM-dd. 문자열 파트를 UTC 로만 계산해 기기 시간대 영향이 없다.
 * 형식이 틀리면 원문을 그대로 돌려준다.
 */
export function addDaysToDate(value: string, n: number): string {
  const m = DATE_PATTERN.exec(value)
  if (!m) return value
  const date = new Date(
    Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + n),
  )
  const y = date.getUTCFullYear()
  const mo = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d = String(date.getUTCDate()).padStart(2, '0')
  return `${y}-${mo}-${d}`
}

/** yyyy-MM-dd → 일(day) 숫자. 형식이 틀리면 null */
export function dayOfMonth(value: string): number | null {
  const m = DATE_PATTERN.exec(value)
  return m ? Number(m[3]) : null
}

/** 지금 KST(Asia/Seoul) 기준 오늘 yyyy-MM-dd. 기기 시간대와 무관하다 */
export function kstTodayString(now: Date = new Date()): string {
  // en-CA 로케일은 yyyy-MM-dd 형식으로 포맷된다
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}
