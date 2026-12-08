import { cn } from '@/lib/utils'

/** 1~3위 배지 색 (메달·이모지 대신 토큰 색) */
const PODIUM_CLASS: Record<number, string> = {
  1: 'bg-brand-yellow-300 text-foreground',
  2: 'bg-brand-gray-75 text-foreground',
  3: 'bg-brand-violet-75 text-foreground',
}

interface Props {
  rank: number
  size?: 's' | 'm'
}

/** 순위 숫자. 1~3위는 색 원형 배지, 그 외는 숫자만 (같은 폭) */
export default function RankBadge({ rank, size = 'm' }: Props) {
  const podium = PODIUM_CLASS[rank]
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full tabular-nums',
        size === 'm' ? 'typo-title-04 h-7 w-7' : 'typo-label-02 h-5 w-5',
        podium ?? 'text-brand-gray-100',
      )}
    >
      {rank}
    </span>
  )
}
