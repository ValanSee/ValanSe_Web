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
        // 오늘의 밸런스: 모바일은 % 를 문구 아래 줄에 둬 좁은 버튼에서도 문구가 폭을 다 쓰게 하고,
        // PC 는 버튼이 넓어 % 를 오른쪽 끝에 띄운다 (빈 아랫줄 때문에 문구가 위로 치우치지 않게)
        accent && 'flex-col gap-0.5 lg:relative',
        tone,
        // 오늘의 밸런스는 재투표 요청 중에도 선택/흐림 상태를 그대로 둔다
        disabled &&
          (accent ? 'cursor-not-allowed' : 'cursor-not-allowed opacity-70'),
      )}
    >
      {accent ? <span className="break-keep lg:px-[5ch]">{label}</span> : label}
      {/* 오늘의 밸런스는 투표 전에도 % 자리를 비워 둔다 → 투표 후 % 가 붙어도 높이 변화 없음 */}
      {accent ? (
        <span
          aria-hidden={percent === undefined}
          className={cn(
            'font-bold tabular-nums lg:absolute lg:right-4 lg:top-1/2 lg:-translate-y-1/2',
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
