import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/nextjs'
import type { LastWeekMe } from '@/types/ranking'
import { RankingRewardDialogView } from './rankingRewardDialog'

/** 닫아도 다시 볼 수 있게 열림 상태를 스토리 안에서 관리한다 */
function Frame({ me }: { me: LastWeekMe }) {
  const [open, setOpen] = useState(true)
  return (
    <div className="min-h-screen p-4">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="typo-body-c-02 rounded-lg border px-3 py-2"
      >
        팝업 다시 열기
      </button>
      <RankingRewardDialogView
        open={open}
        me={me}
        onClose={() => setOpen(false)}
        onEquip={() => setOpen(false)}
      />
    </div>
  )
}

const meta = {
  title: 'Pages/Main/RankingRewardDialog',
  component: Frame,
  parameters: { nextjs: { appDirectory: true } },
} satisfies Meta<typeof Frame>

export default meta
type Story = StoryObj<typeof meta>

// 1위 · 보상 100P
export const First: Story = {
  args: { me: { rank: 1, points: 1530, rewardPoint: 100 } },
}

// 3위 · 보상 30P
export const Third: Story = {
  args: { me: { rank: 3, points: 990, rewardPoint: 30 } },
}

// 보상 0P — 본문에서 포인트 부분 생략
export const ZeroReward: Story = {
  args: { me: { rank: 2, points: 1210, rewardPoint: 0 } },
}
