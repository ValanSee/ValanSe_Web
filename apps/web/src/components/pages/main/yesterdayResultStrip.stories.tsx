import type { Meta, StoryObj } from '@storybook/nextjs'
import type { DailyVoteSummary } from '@/types/dailyVote'
import YesterdayResultStrip from './yesterdayResultStrip'

const base: DailyVoteSummary = {
  date: '2026-11-25',
  voteId: 998,
  question: '짜장 vs 짬뽕',
  optionA: '짜장',
  optionB: '짬뽕',
  aCount: 62,
  bCount: 38,
  winner: 'A',
  myBonusPoint: 5,
}

const meta = {
  title: 'Pages/Main/YesterdayResultStrip',
  component: YesterdayResultStrip,
  // next/link 사용 — app router 모킹
  parameters: { nextjs: { appDirectory: true } },
  args: { summary: base },
  render: (args) => (
    <div className="max-w-sm p-4">
      <YesterdayResultStrip {...args} />
    </div>
  ),
} satisfies Meta<typeof YesterdayResultStrip>

export default meta
type Story = StoryObj<typeof meta>

// A 승리 + 내가 이긴 편 (+5P)
export const WinnerA_Won: Story = {}

// B 승리 + 내가 진 편
export const WinnerB_Lost: Story = {
  args: {
    summary: { ...base, aCount: 40, bCount: 60, winner: 'B', myBonusPoint: 0 },
  },
}

// 동률 — 참여자 전원 +10P
export const Tie: Story = {
  args: {
    summary: { ...base, aCount: 50, bCount: 50, winner: 'TIE', myBonusPoint: 10 },
  },
}

// 어제 참여 안 함 — 내 결과 줄 없음
export const NotParticipated: Story = {
  args: { summary: { ...base, myBonusPoint: null } },
}

// 정산 전 — 아무것도 렌더하지 않는다
export const Unsettled: Story = {
  args: {
    summary: { ...base, aCount: null, bCount: null, winner: null, myBonusPoint: null },
  },
}
