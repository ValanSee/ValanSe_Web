import type { Metadata } from 'next'
import RankingPage from '@/components/pages/ranking/rankingPage'
import {
  getLastWeekWinnersServer,
  getWeeklyRankingServer,
} from '@/api/pages/valanse/listServer'
import { BASE_OPEN_GRAPH } from '@/constants/seo'

const TITLE = '이번 주 랭킹'
const DESCRIPTION =
  '밸런스 게임에 참여하고 모은 이번 주 포인트 순위를 확인해 보세요. 랭킹은 매주 월요일에 새로 시작하고, 지난주 1·2·3위에게는 보상 포인트를 드려요.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/ranking' },
  openGraph: {
    ...BASE_OPEN_GRAPH,
    url: '/ranking',
    title: TITLE,
    description: DESCRIPTION,
  },
}

// (public) 그룹이라 정적 생성 + ISR. 서버 랭킹 캐시와 같은 60초마다 갱신
export const revalidate = 60

export default async function Page() {
  // 비로그인 기준 SSR. 실패(null)면 클라이언트에서 다시 조회
  const [ranking, lastWeek] = await Promise.all([
    getWeeklyRankingServer(),
    getLastWeekWinnersServer(),
  ])
  return <RankingPage initialRanking={ranking} initialLastWeek={lastWeek} />
}
