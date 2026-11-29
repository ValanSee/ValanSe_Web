import { cn } from '@/lib/utils'
import type { DailyVoteSummary } from '@/types/dailyVote'
import { percent } from '@/components/pages/main/todayBalanceCopy'

interface Props {
  summary: DailyVoteSummary
  className?: string
}

/** A:B 결과 막대. 승리한 쪽은 primary, 진 쪽은 회색 */
export default function TodayResultBar({ summary, className }: Props) {
  const [aPct, bPct] = percent(summary.aCount ?? 0, summary.bCount ?? 0)
  const aWins = summary.winner === 'A'
  const bWins = summary.winner === 'B'
  const tie = summary.winner === 'TIE'

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-brand-gray-50">
        <div
          className={cn(
            'h-full',
            aWins || tie ? 'bg-primary' : 'bg-brand-gray-75',
          )}
          style={{ width: `${aPct}%` }}
        />
        <div
          className={cn(
            'h-full',
            bWins || tie ? 'bg-primary' : 'bg-brand-gray-75',
          )}
          style={{ width: `${bPct}%` }}
        />
      </div>
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            'typo-title-03',
            aWins ? 'text-primary' : 'text-foreground',
          )}
        >
          {summary.optionA} {aPct}%
        </span>
        <span
          className={cn(
            'typo-title-03 text-right',
            bWins ? 'text-primary' : 'text-foreground',
          )}
        >
          {bPct}% {summary.optionB}
        </span>
      </div>
    </div>
  )
}
