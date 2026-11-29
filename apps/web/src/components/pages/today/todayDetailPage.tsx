import Link from 'next/link'
import Header from '@/components/_shared/header'
import TodayResultBar from '@/components/pages/today/todayResultBar'
import { formatTodayDate } from '@/components/pages/today/todayDate'
import { cn } from '@/lib/utils'
import { DESKTOP_PAGE_COLUMN } from '@/constants/layout'
import type { DailyVoteSummary } from '@/types/dailyVote'

interface Props {
  summary: DailyVoteSummary
}

/** 승리 문구. 정산 전(NONE/null)이면 null */
function winnerLabel(s: DailyVoteSummary): string | null {
  if (s.winner === 'TIE') return '무승부!'
  if (s.winner === 'A') return `${s.optionA}파 승리!`
  if (s.winner === 'B') return `${s.optionB}파 승리!`
  return null
}

/** 하루치 오늘의 밸런스 결과 (서버 컴포넌트, ISR) */
export default function TodayDetailPage({ summary }: Props) {
  const label = winnerLabel(summary)
  const total = (summary.aCount ?? 0) + (summary.bCount ?? 0)

  return (
    <div
      className={cn(
        'flex min-h-screen flex-col bg-card pb-24',
        DESKTOP_PAGE_COLUMN,
      )}
    >
      <Header title="오늘의 밸런스 결과" showBackButton titleAs="p" />
      <main className="flex flex-col gap-5 px-4 pt-4">
        <div className="flex flex-col gap-2">
          <p className="typo-label-01 text-muted-foreground">
            {formatTodayDate(summary.date)}
          </p>
          <h1 className="typo-heading-04 text-foreground">
            {summary.question}
          </h1>
          <p className="typo-body-b-01 text-brand-gray-200">
            {summary.optionA} vs {summary.optionB}
          </p>
        </div>

        <section
          aria-label="최종 결과"
          className="flex flex-col gap-3 rounded-2xl bg-brand-gray-50 p-4"
        >
          {label && <p className="typo-title-02 text-primary">{label}</p>}
          <TodayResultBar summary={summary} />
          <p className="typo-label-01 text-muted-foreground">
            총 {total.toLocaleString('ko-KR')}명 참여
          </p>
        </section>

        <div className="flex flex-col gap-2">
          {summary.voteId !== null && (
            <Link
              href={`/poll/${summary.voteId}`}
              className="typo-body-c-02 text-primary"
            >
              게임 보러 가기 ›
            </Link>
          )}
          <Link href="/today" className="typo-body-c-02 text-muted-foreground">
            지난 오늘의 밸런스 모아보기 ›
          </Link>
        </div>
      </main>
    </div>
  )
}
