import EmptyState from '@/components/_shared/emptyState'
import { Chip } from '@/components/ui/chip'
import { cn } from '@/lib/utils'
import type { WeeklyRankEntry } from '@/types/ranking'
import RankBadge from './rankBadge'
import { formatPoints, UNKNOWN_NICKNAME } from './rankingCopy'

interface Props {
  top: WeeklyRankEntry[]
  /** 내 순위. 상위 목록 안이면 그 줄을 강조한다 */
  myRank?: number | null
}

/** 이번 주 상위 목록 (최대 20명) */
export default function RankingList({ top, myRank }: Props) {
  if (top.length === 0) {
    return <EmptyState text="아직 이번 주 순위가 없어요" />
  }

  return (
    <ol className="flex flex-col gap-1">
      {top.map((entry) => {
        const isMe = myRank != null && entry.rank === myRank
        return (
          <li
            key={entry.rank}
            aria-current={isMe ? 'true' : undefined}
            className={cn(
              'flex items-center gap-3 rounded-xl px-3 py-2.5',
              isMe && 'bg-brand-violet-50',
            )}
          >
            <RankBadge rank={entry.rank} />
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <span className="typo-title-03 truncate text-foreground">
                {entry.nickname ?? UNKNOWN_NICKNAME}
              </span>
              {isMe && <span className="sr-only">(나)</span>}
              {/* 칭호 없으면(null) 숨김. 닉네임이 먼저 줄고, 긴 칭호는 말줄임 */}
              {entry.titleName && (
                <Chip
                  size="s"
                  status="secondary"
                  className="max-w-[45%] shrink-0"
                >
                  <span className="truncate">{entry.titleName}</span>
                </Chip>
              )}
            </div>
            <span className="typo-title-03 shrink-0 tabular-nums text-foreground">
              {formatPoints(entry.points)}P
            </span>
          </li>
        )
      })}
    </ol>
  )
}
