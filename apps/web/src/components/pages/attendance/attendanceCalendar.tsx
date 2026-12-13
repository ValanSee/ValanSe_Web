import StampIcon from '@/components/_shared/icons/stampIcon'
import {
  addDaysToDate,
  dayOfMonth,
  formatTodayDate,
} from '@/components/pages/today/todayDate'
import { cn } from '@/lib/utils'

/** 오늘 앞으로 보여 줄 지난 날 수 / 뒤로 보여 줄 다가올 날 수 (합 14칸, 시안 C안 배치) */
const PAST_DAYS = 10
const UPCOMING_DAYS = 3

interface Props {
  /** 출석한 날짜 yyyy-MM-dd */
  days: string[]
  /** 기준 오늘 (KST yyyy-MM-dd) */
  today: string
  /** 다음 주간 보너스 날짜 yyyy-MM-dd — 칸 안에 있으면 `+N` 배지 */
  nextBonusDay?: string
  nextBonusPoint?: number
  /** 방금 찍은 도장 날짜 — 한 번 찍히는 효과 */
  stampedDay?: string | null
}

type CellKind = 'attended' | 'today' | 'missed' | 'upcoming'

/**
 * 최근 2주 출석 달력. 오늘 기준 지난 10일 + 오늘 + 다가올 3일.
 * 날짜는 문자열 파트로만 계산해 기기 시간대 영향이 없다.
 */
export default function AttendanceCalendar({
  days,
  today,
  nextBonusDay,
  nextBonusPoint = 5,
  stampedDay,
}: Props) {
  const attended = new Set(days)
  const cells = Array.from({ length: PAST_DAYS + 1 + UPCOMING_DAYS }, (_, i) =>
    addDaysToDate(today, i - PAST_DAYS),
  )

  const kindOf = (date: string): CellKind => {
    if (attended.has(date)) return 'attended'
    if (date === today) return 'today'
    return date < today ? 'missed' : 'upcoming'
  }

  const labelOf = (date: string, kind: CellKind): string => {
    const base = formatTodayDate(date, false)
    switch (kind) {
      case 'attended':
        return date === today ? `${base} 오늘, 출석 완료` : `${base} 출석`
      case 'today':
        return `${base} 오늘, 아직 출석 전`
      case 'missed':
        return `${base} 출석 안 함`
      case 'upcoming':
        return base
    }
  }

  return (
    <ol className="grid grid-cols-7 gap-1.5" aria-label="최근 2주 출석">
      {cells.map((date) => {
        const kind = kindOf(date)
        const isBonus = date === nextBonusDay && kind !== 'attended'
        const label = isBonus
          ? `${labelOf(date, kind)}, 보너스 +${nextBonusPoint}P`
          : labelOf(date, kind)
        return (
          <li
            key={date}
            className={cn(
              'relative flex h-10 items-center justify-center rounded-xl tabular-nums',
              kind === 'attended' && 'bg-primary text-primary-foreground',
              // 출석한 오늘도 테두리로 구분
              kind === 'attended' &&
                date === today &&
                'ring-2 ring-brand-violet-100 ring-offset-1',
              kind === 'today' ? 'typo-title-04' : 'typo-body-c-03',
              kind === 'today' &&
                'border-2 border-primary bg-card text-primary',
              kind === 'missed' &&
                'border border-dashed border-brand-gray-75 bg-card text-brand-gray-100',
              kind === 'upcoming' && 'bg-brand-gray-50 text-brand-gray-100',
            )}
          >
            <span className="sr-only">{label}</span>
            {kind === 'attended' ? (
              <StampIcon
                size={18}
                className={cn(
                  date === stampedDay &&
                    'duration-500 animate-in fade-in zoom-in-150',
                )}
              />
            ) : (
              <span aria-hidden>{dayOfMonth(date)}</span>
            )}
            {isBonus && (
              <span
                aria-hidden
                className="typo-label-01 absolute -right-1 -top-2 rounded-full bg-brand-yellow-300 px-1.5 text-brand-black"
              >
                +{nextBonusPoint}
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}
