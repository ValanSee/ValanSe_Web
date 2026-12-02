'use client'

import { cn } from '@/lib/utils'

interface Props {
  label: string
  selected: boolean
  disabled?: boolean
  onClick: () => void
  /** 투표 후 비율 표시 (오늘의 밸런스) */
  percent?: number
  /** 선택을 노랑으로 강조하고 고르지 않은 쪽은 흐리게 (오늘의 밸런스) */
  accent?: boolean
}

/** 홈 히어로 카드의 흰 선택지 버튼 (뜨고 있는 밸런스 · 오늘의 밸런스 공용) */
export default function HeroOptionButton({
  label,
  selected,
  disabled,
  onClick,
  percent,
  accent,
}: Props) {
  const tone = accent
    ? selected
      ? 'bg-brand-yellow-300 text-brand-black ring-2 ring-inset ring-primary-foreground'
      : percent !== undefined
        ? 'bg-card/90 text-primary opacity-60 hover:opacity-80'
        : 'bg-card/90 text-primary hover:bg-card'
    : selected
      ? 'bg-card text-primary'
      : 'bg-card/90 text-primary hover:bg-card'

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      className={cn(
        'typo-label-02 flex min-h-12 items-center justify-center gap-1 rounded-xl px-4 py-3 text-center transition-[colors,transform,opacity] active:scale-[0.98] disabled:active:scale-100',
        tone,
        // 오늘의 밸런스는 재투표 요청 중에도 선택/흐림 상태를 그대로 둔다
        disabled &&
          (accent ? 'cursor-not-allowed' : 'cursor-not-allowed opacity-70'),
      )}
    >
      {/* 오늘의 밸런스는 비율 칸과 같은 폭의 빈 칸을 왼쪽에도 둬 문구가 가운데에 오게 한다 */}
      {accent && <span aria-hidden className="w-[4.5ch] shrink-0" />}
      {label}
      {/* 오늘의 밸런스는 투표 전에도 비율 자리를 같은 폭으로 비워 둔다 → 투표 후 % 가 붙어도 줄바꿈·높이 변화 없음 */}
      {accent ? (
        <span
          aria-hidden={percent === undefined}
          className={cn(
            'w-[4.5ch] shrink-0 text-start font-bold tabular-nums',
            percent === undefined && 'invisible',
          )}
        >
          {percent ?? 0}%
        </span>
      ) : (
        percent !== undefined && (
          <span className="font-bold tabular-nums">{percent}%</span>
        )
      )}
    </button>
  )
}
