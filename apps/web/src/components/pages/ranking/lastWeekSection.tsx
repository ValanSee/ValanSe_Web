import type { LastWeekWinner } from '@/types/ranking'
import RankBadge from './rankBadge'
import { formatPoints, UNKNOWN_NICKNAME } from './rankingCopy'

interface Props {
  winners: LastWeekWinner[]
}

/** 지난주 1·2·3위. 정산 전(빈 배열)이면 그리지 않는다 */
export default function LastWeekSection({ winners }: Props) {
  if (winners.length === 0) return null

  return (
    <section
      aria-labelledby="last-week-title"
      className="rounded-2xl bg-brand-gray-50 px-4 py-3"
    >
      <h2 id="last-week-title" className="typo-title-03 text-foreground">
        지난주 1·2·3위
      </h2>
      <ol className="mt-2 flex flex-col gap-2">
        {winners.map((winner) => (
          <li key={winner.rank} className="flex items-center gap-2">
            <RankBadge rank={winner.rank} size="s" />
            <span className="typo-body-c-01 min-w-0 flex-1 truncate text-foreground">
              {winner.nickname ?? UNKNOWN_NICKNAME}
            </span>
            <span className="typo-body-c-02 shrink-0 tabular-nums text-brand-gray-100">
              {formatPoints(winner.points)}P
            </span>
            {/* 보상 자격이 없어 0P 지급이면 보상 표시를 숨긴다 */}
            {winner.rewardPoint > 0 && (
              <span className="typo-label-02 shrink-0 tabular-nums text-primary">
                +{formatPoints(winner.rewardPoint)}P
              </span>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}
