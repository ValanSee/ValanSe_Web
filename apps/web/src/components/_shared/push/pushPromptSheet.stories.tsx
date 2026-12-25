import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/nextjs'
import { PushPromptSheet } from './pushPromptSheet'

interface FrameProps {
  title: string
  description?: string
  busy?: boolean
}

/** 닫아도 다시 볼 수 있게 열림 상태를 스토리 안에서 관리한다 */
function Frame({ title, description, busy }: FrameProps) {
  const [open, setOpen] = useState(true)
  return (
    <div className="min-h-screen p-4">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="typo-body-c-02 rounded-lg border px-3 py-2"
      >
        시트 다시 열기
      </button>
      <PushPromptSheet
        open={open}
        title={title}
        description={description}
        busy={busy}
        onAccept={() => setOpen(false)}
        onLater={() => setOpen(false)}
      />
    </div>
  )
}

const meta = {
  title: 'Shared/PushPromptSheet',
  component: Frame,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Frame>
export default meta
type Story = StoryObj<typeof meta>

export const DailyAlert: Story = {
  args: {
    title: '매일 저녁 8시에 오늘의 밸런스 알려드릴까요?',
    description:
      '출석 기록도 이어갈 수 있어요. 언제든 알림 설정에서 끌 수 있어요.',
  },
}

export const CommentAlert: Story = {
  args: { title: '댓글이 달리면 알려드릴까요?' },
}

export const Saving: Story = {
  args: { ...DailyAlert.args, busy: true },
}
