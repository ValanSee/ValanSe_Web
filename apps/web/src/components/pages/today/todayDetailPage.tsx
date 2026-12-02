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
        'flex min-h-screen flex-col bg-card pb-24 lg:bg-transparent',
        DESKTOP_PAGE_COLUMN,
      )}
    >
      {/* PC 는 상단 GNB 가 있어 모바일 뒤로가기 헤더를 숨기고 본문을 카드로 올린다 */}
      <Header
        className="lg:hidden"
        title="오늘의 밸런스 결과"
        showBackButton
        titleAs="p"
      />
      <main className="flex flex-col gap-5 px-4 pt-4 lg:mt-ds-8 lg:rounded-2xl lg:bg-card lg:p-ds-6 lg:shadow-[0_0_4px_rgba(0,0,0,0.06)]">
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
          {/* 참여자가 없던 날은 0% · 0% 막대 대신 안내 문구만 */}
          {total === 0 ? (
            <p className="typo-body-b-01 text-brand-gray-200">
              이날은 참여한 사람이 없었어요
            </p>
          ) : (
            <>
              {label && <p className="typo-title-02 text-primary">{label}</p>}
              <TodayResultBar summary={summary} />
              <p className="typo-label-01 text-muted-foreground">
                총 {total.toLocaleString('ko-KR')}명 참여
              </p>
            </>
          )}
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
