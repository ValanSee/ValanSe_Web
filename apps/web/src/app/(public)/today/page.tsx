import type { Metadata } from 'next'
import TodayListPage from '@/components/pages/today/todayListPage'
import { fetchDailyVotesForServer } from '@/api/pages/valanse/listServer'
import { BASE_OPEN_GRAPH } from '@/constants/seo'

const TITLE = '지난 오늘의 밸런스 모아보기'
const DESCRIPTION =
  '매일 자정에 마감되는 오늘의 밸런스 게임의 지난 결과를 모아봤어요. 어떤 선택지가 이겼는지 확인해 보세요.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/today' },
  openGraph: {
    ...BASE_OPEN_GRAPH,
    url: '/today',
    title: TITLE,
    description: DESCRIPTION,
  },
}

// (public) 그룹이라 정적 생성 + ISR. 5분마다 백그라운드 갱신
export const revalidate = 300

export default async function Page() {
  // 실패(null)면 빈 목록으로 렌더
  const list = await fetchDailyVotesForServer()
  return (
    <TodayListPage
      initialItems={list?.items ?? []}
      initialNextCursor={list?.nextCursor ?? null}
    />
  )
}
