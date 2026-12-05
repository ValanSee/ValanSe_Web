import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/nextjs'
import type { AttendanceStatus } from '@/types/attendance'
import { AttendanceSheetView } from './attendanceSheet'

const TODAY = '2026-12-02'

const notYet: AttendanceStatus = {
  attendedToday: false,
  currentStreak: 6,
  nextBonus: { day: 7, point: 5 },
  monthPerfectPossible: true,
  days: ['2026-12-01', '2026-11-30', '2026-11-29'],
  reward: null,
}

/** 닫아도 다시 볼 수 있게 열림 상태를 스토리 안에서 관리한다 */
function Frame({ status }: { status: AttendanceStatus }) {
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
      <AttendanceSheetView
        open={open}
        status={status}
        today={TODAY}
        attending={false}
        onAttend={() => {}}
        onDismiss={() => setOpen(false)}
      />
    </div>
  )
}

const meta = {
  title: 'Pages/Main/AttendanceSheet',
  component: Frame,
  parameters: { layout: 'fullscreen' },
  args: { status: notYet },
} satisfies Meta<typeof Frame>

export default meta
type Story = StoryObj<typeof meta>

/** 연속 6일 — 오늘 출석이 7일 보너스 날이라 안내가 뜬다 */
export const NotYet: Story = {}

/** 방금 출석 — 기본 +1P + 7일 보너스 칩 */
export const JustAttendedWithBonus: Story = {
  args: {
    status: {
      ...notYet,
      attendedToday: true,
      currentStreak: 7,
      nextBonus: { day: 14, point: 10 },
      days: [TODAY, ...notYet.days],
      reward: { point: 6, bonuses: [{ kind: 'ATTENDANCE_WEEK', point: 5 }] },
    },
  },
}

/** 연속 0일 — 첫 출석 안내 문구 */
export const ZeroStreak: Story = {
  args: {
    status: {
      attendedToday: false,
      currentStreak: 0,
      nextBonus: { day: 7, point: 5 },
      monthPerfectPossible: true,
      days: [],
      reward: null,
    },
  },
}
