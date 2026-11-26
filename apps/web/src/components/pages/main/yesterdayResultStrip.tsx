import Link from 'next/link'
import PointCoinIcon from '@/components/_shared/icons/pointCoinIcon'
import type { DailyVoteSummary } from '@/types/dailyVote'
import { yesterdayMyLine, yesterdayResultLine } from './todayBalanceCopy'

interface Props {
  summary: DailyVoteSummary
}

/**
 * 홈 히어로 바로 아래 "어제의 결과" 띠.
 * 정산 전(winner 없음/NONE)이면 렌더하지 않는다. 보너스(5·10P)를 받았을 때만 코인 아이콘을 보인다.
 */
export default function YesterdayResultStrip({ summary }: Props) {
  const resultLine = yesterdayResultLine(summary)
  if (!resultLine) return null

  const myLine = yesterdayMyLine(summary)
  const gotBonus = summary.myBonusPoint === 5 || summary.myBonusPoint === 10

  return (
    <section
      aria-label="어제의 결과"
      className="rounded-2xl bg-brand-gray-50 px-4 py-3"
    >
      <h3 className="typo-label-01 text-muted-foreground">어제의 결과</h3>
      <p className="typo-body-c-02 mt-1 text-foreground">{resultLine}</p>
      <div className="mt-1 flex items-center justify-between gap-2">
        {myLine ? (
          <span className="typo-label-01 inline-flex items-center gap-1 text-primary">
            {gotBonus && <PointCoinIcon size={14} />}
            {myLine}
          </span>
        ) : (
          <span />
        )}
        <Link
          href={`/today/${summary.date}`}
          className="typo-label-01 shrink-0 text-muted-foreground"
        >
          결과 ›
        </Link>
      </div>
    </section>
  )
}
