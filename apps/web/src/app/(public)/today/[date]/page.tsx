import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import TodayDetailPage from '@/components/pages/today/todayDetailPage'
import {
  formatTodayDate,
  isValidDateParam,
} from '@/components/pages/today/todayDate'
import { percent } from '@/components/pages/main/todayBalanceCopy'
import { fetchDailyVoteByDateForServer } from '@/api/pages/valanse/listServer'
import { BASE_OPEN_GRAPH } from '@/constants/seo'

type Props = {
  params: Promise<{ date: string }>
}

// 지난 날짜 결과는 거의 안 바뀌므로 1시간 ISR
export const revalidate = 3600

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { date } = await params
  if (!isValidDateParam(date)) return {}
  const path = `/today/${date}`
  const summary = await fetchDailyVoteByDateForServer(date)
  if (!summary) {
    return {
      alternates: { canonical: path },
      openGraph: { ...BASE_OPEN_GRAPH, url: path },
    }
  }

  const [aPct, bPct] = percent(summary.aCount ?? 0, summary.bCount ?? 0)
  const title = `${summary.question} — ${formatTodayDate(date, false)} 오늘의 밸런스 결과`
  const description = `${summary.optionA} ${aPct}% : ${bPct}% ${summary.optionB}. ${formatTodayDate(date, false)} 오늘의 밸런스 최종 결과를 확인해 보세요.`

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { ...BASE_OPEN_GRAPH, url: path, title, description },
    twitter: { card: 'summary_large_image', title, description },
  }
}

// 응답 스트리밍 전에 notFound() 가 실행돼야 실제 HTTP 404 가 내려간다 (loading.tsx 를 두지 않는다)
export default async function Page({ params }: Props) {
  const { date } = await params
  if (!isValidDateParam(date)) notFound()
  const summary = await fetchDailyVoteByDateForServer(date)
  if (!summary) notFound()
  return <TodayDetailPage summary={summary} />
}
