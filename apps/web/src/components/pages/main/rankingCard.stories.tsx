import type { Meta, StoryObj } from '@storybook/nextjs'
import type { WeeklyRanking } from '@/types/ranking'
import { RankingCardView } from './rankingCard'

// 스토리는 기기 날짜와 상관없이 같은 시각을 그린다 (목요일 KST 정오 → 4일 남음)
const NOW = new Date('2026-12-03T12:00:00+09:00')

const RANKING: WeeklyRanking = {
  weekStart: '2026-11-30',
  weekEnd: '2026-12-06',
  endsAt: '2026-12-07T00:00:00+09:00',
  top: [
    { rank: 1, nickname: '밸런스장인', titleName: '주간 1위', points: 1280 },
    { rank: 2, nickname: '오늘도투표', titleName: null, points: 1225 },
    {
      rank: 3,
      nickname: '아주아주긴닉네임을가진사람입니다정말로',
      titleName: '밸런스 고수',
      points: 1170,
    },
    { rank: 4, nickname: '짜장vs짬뽕', titleName: null, points: 1115 },
  ],
  me: { rank: 7, points: 950 },
}

const meta = {
  title: 'Pages/Main/RankingCard',
  component: RankingCardView,
  parameters: { nextjs: { appDirectory: true } },
  args: { ranking: RANKING, isLoggedIn: true, now: NOW },
  decorators: [
    (Story) => (
      <div className="max-w-sm p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof RankingCardView>

export default meta
type Story = StoryObj<typeof meta>

// 1~3위 + 내 순위 `나 7위 · 950P` (4위는 카드에 안 나옴)
export const Default: Story = {}

// 비로그인 — 내 순위 줄 없음
export const Guest: Story = {
  args: { ranking: { ...RANKING, me: null }, isLoggedIn: false },
}

// 로그인했지만 이번 주 0P — 순위 대신 안내
export const MeZero: Story = {
  args: { ranking: { ...RANKING, me: { rank: null, points: 0 } } },
}

// 조회 중 — 실제 카드와 같은 높이의 스켈레톤
export const Loading: Story = {
  args: { ranking: null, now: null },
}
