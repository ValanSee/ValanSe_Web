import type { Meta, StoryObj } from '@storybook/nextjs'
import type { DailyVoteToday } from '@/types/dailyVote'
import FortuneCard from './fortuneCard'

const daily: DailyVoteToday = {
  date: '2026-12-02',
  endsAt: '2026-12-03T00:00:00+09:00',
  voteId: 999,
  question: '평생 여름만 살기 vs 평생 겨울만 살기',
  options: [
    { id: 101, label: 'A', content: '여름' },
    { id: 102, label: 'B', content: '겨울' },
  ],
  todayACount: 51,
  todayBCount: 49,
  my: null,
}

const meta = {
  title: 'Pages/Main/FortuneCard',
  component: FortuneCard,
  // useGoToLogin 이 next/navigation 라우터를 쓰므로 app router 모킹
  parameters: { nextjs: { appDirectory: true } },
  args: { mbti: 'INTJ', profileLoaded: true, isLoggedIn: true, daily },
  decorators: [
    (Story) => (
      <div className="max-w-sm p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof FortuneCard>

export default meta
type Story = StoryObj<typeof meta>

// 접힌 상태 (펼침 기억을 지워 항상 접힌 채로 시작)
export const Collapsed: Story = {
  beforeEach: () => {
    localStorage.removeItem('fortuneOpened')
  },
}

// 펼친 상태 (오늘 이미 펼친 것으로 기억)
export const Opened: Story = {
  beforeEach: () => {
    localStorage.setItem(
      'fortuneOpened',
      new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(
        new Date(),
      ),
    )
  },
}

// 비로그인 — 로그인 유도
export const Guest: Story = { args: { isLoggedIn: false } }

// 오늘의 밸런스 없음 — 행운 선택 줄 숨김
export const NoDaily: Story = {
  args: { daily: null },
  beforeEach: Opened.beforeEach,
}

// 로그인 직후 프로필 응답 전 — 접힌 카드와 같은 높이의 빈 자리
export const ProfileLoading: Story = {
  args: { mbti: undefined, profileLoaded: false },
}
