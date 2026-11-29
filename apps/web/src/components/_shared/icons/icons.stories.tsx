import type { Meta, StoryObj } from '@storybook/nextjs'
import AlarmClockIcon from './alarmClockIcon'
import CalendarIcon from './calendarIcon'
import FlameIcon from './flameIcon'
import PointCoinIcon from './pointCoinIcon'
import StampIcon from './stampIcon'

const meta = {
  title: 'Shared/Icons',
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

// 노랑 배경: 마감 배지 (검정 시계)
export const OnYellow: Story = {
  render: () => (
    <div className="flex items-center gap-3 bg-brand-yellow-300 p-4 text-brand-black">
      <AlarmClockIcon size={14} />
      <AlarmClockIcon size={40} />
      <PointCoinIcon size={14} />
      <PointCoinIcon size={40} />
      <FlameIcon size={14} />
      <FlameIcon size={40} />
      <StampIcon size={14} />
      <StampIcon size={40} />
      <CalendarIcon size={14} />
      <CalendarIcon size={40} />
    </div>
  ),
}

// 보라 배경: 타이머 칩 (흰 시계)
export const OnViolet: Story = {
  render: () => (
    <div className="flex items-center gap-3 bg-primary p-4 text-primary-foreground">
      <AlarmClockIcon size={14} />
      <AlarmClockIcon size={40} />
      <PointCoinIcon size={14} />
      <PointCoinIcon size={40} />
      <FlameIcon size={14} />
      <FlameIcon size={40} />
      <StampIcon size={14} />
      <StampIcon size={40} />
      <CalendarIcon size={14} />
      <CalendarIcon size={40} />
    </div>
  ),
}

// 흰 배경: 포인트 칩
export const OnWhite: Story = {
  render: () => (
    <div className="flex items-center gap-3 bg-white p-4 text-brand-black">
      <AlarmClockIcon size={14} />
      <AlarmClockIcon size={40} />
      <PointCoinIcon size={14} />
      <PointCoinIcon size={40} />
      <FlameIcon size={14} />
      <FlameIcon size={40} />
      <StampIcon size={14} />
      <StampIcon size={40} />
      <CalendarIcon size={14} />
      <CalendarIcon size={40} />
    </div>
  ),
}
