import { Icon } from '@/components/ui/icon'
import { cn } from '@/lib/utils'
import type { WeeklyRankMe } from '@/types/ranking'
import { myRankLine } from './rankingCopy'

/**
 * 내 순위 자리 상태.
 * - pending: SSR·첫 렌더(로그인 여부 모름) 또는 로그인 기준 조회 중 → 같은 높이의 스켈레톤
 * - guest: 비로그인 → 로그인 유도
 * - member: 내 순위 (rank null 이면 이번 주 0P)
 * - hidden: 로그인했지만 내 순위를 받지 못함(조회 실패 등) → 그리지 않음
 */
export type MyRankState =
  | { kind: 'pending' }
  | { kind: 'guest' }
  | { kind: 'member'; me: WeeklyRankMe }
  | { kind: 'hidden' }

interface Props {
  state: MyRankState
  onLogin: () => void
}

const BAR =
  'flex h-12 w-full items-center justify-between gap-2 rounded-xl px-4'

/** 목록 아래에 붙는 내 순위 바. 스크롤해도 화면 아래에 고정된다 */
export default function MyRankBar({ state, onLogin }: Props) {
  if (state.kind === 'hidden') return null

  let content: React.ReactNode
  if (state.kind === 'pending') {
    content = (
      <div
        className="h-12 animate-pulse rounded-xl bg-brand-gray-50"
        aria-hidden
      />
    )
  } else if (state.kind === 'guest') {
    content = (
      <button
        type="button"
        onClick={onLogin}
        className={cn(BAR, 'typo-title-04 bg-brand-violet-50 text-primary')}
      >
        로그인하고 내 순위 보기
        <Icon
          icon="icon-park-outline:right"
          width={16}
          className="shrink-0"
          aria-hidden
        />
      </button>
    )
  } else {
    const ranked = state.me.rank !== null
    content = (
      <p
        className={cn(
          BAR,
          ranked
            ? 'typo-title-03 bg-primary text-primary-foreground'
            : 'typo-body-c-02 bg-brand-violet-50 text-primary',
        )}
      >
        <span className="truncate">{myRankLine(state.me)}</span>
      </p>
    )
  }

  return (
    <div className="sticky bottom-0 z-10 bg-card pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2">
      {content}
    </div>
  )
}
