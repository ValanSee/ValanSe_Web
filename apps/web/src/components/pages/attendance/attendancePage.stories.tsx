import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/nextjs'
import type { AttendanceStatus } from '@/types/attendance'
import { addDaysToDate } from '@/components/pages/today/todayDate'
import { AttendanceView } from './attendancePage'

/** today 부터 거꾸로 n일 (내림차순) */
function streakDays(today: string, n: number, offset = 0): string[] {
  return Array.from({ length: n }, (_, i) =>
    addDaysToDate(today, -(i + offset)),
  )
}

const TODAY = '2026-11-29'
// 스토리는 기기 날짜와 상관없이 같은 날을 그린다 (KST 정오)
const NOW = new Date('2026-11-29T12:00:00+09:00')

interface FrameProps {
  status: AttendanceStatus
  dailyStreak?: number | null
  stampedDay?: string | null
  now?: Date
}

/** 미출석 상태면 출석하기를 눌러 POST 응답처럼 바꿔 본다 (0.6초 지연) */
function AttendanceFrame({
  status: initial,
  dailyStreak,
  stampedDay,
  now = NOW,
}: FrameProps) {
  const [status, setStatus] = useState(initial)
  const [attending, setAttending] = useState(false)
  const [stamped, setStamped] = useState(stampedDay ?? null)

  const handleAttend = () => {
    setAttending(true)
    setTimeout(() => {
      const streak = status.currentStreak + 1
      setStatus({
        ...status,
        attendedToday: true,
        currentStreak: streak,
        nextBonus: { day: (Math.floor(streak / 7) + 1) * 7, point: 5 },
        days: [TODAY, ...status.days],
        reward:
          streak % 7 === 0
            ? { point: 6, bonuses: [{ kind: 'ATTENDANCE_WEEK', point: 5 }] }
            : { point: 1, bonuses: [] },
      })
      setStamped(TODAY)
      setAttending(false)
    }, 600)
  }

  return (
    <div className="mx-auto max-w-sm bg-card">
      <AttendanceView
        status={status}
        attending={attending}
        onAttend={handleAttend}
        dailyStreak={dailyStreak}
        stampedDay={stamped}
        now={now}
      />
    </div>
  )
}

const meta = {
  title: 'Pages/Attendance/AttendancePage',
  component: AttendanceFrame,
  parameters: { nextjs: { appDirectory: true } },
} satisfies Meta<typeof AttendanceFrame>

export default meta
type Story = StoryObj<typeof meta>

// 연속 6일 · 오늘 미출석 → 오늘 출석하면 7일째 보너스 (11-22 빠짐)
export const NotYet: Story = {
  args: {
    status: {
      attendedToday: false,
      currentStreak: 6,
      nextBonus: { day: 7, point: 5 },
      monthPerfectPossible: false,
      days: [
        ...streakDays(TODAY, 6, 1),
        '2026-11-21',
        '2026-11-20',
        '2026-11-19',
      ],
      reward: null,
    },
    dailyStreak: 3,
  },
}

// 오늘 이미 출석 (GET 응답이라 reward null) · 3일 뒤 보너스
export const Attended: Story = {
  args: {
    status: {
      attendedToday: true,
      currentStreak: 4,
      nextBonus: { day: 7, point: 5 },
      monthPerfectPossible: false,
      days: [...streakDays(TODAY, 4), '2026-11-24', '2026-11-23'],
      reward: null,
    },
    dailyStreak: 5,
  },
}

// 방금 출석해 7일 연속 보너스 — 서버 합계 6P, 화면은 `+1P 출석 완료` · `7일 연속 보너스 +5P`
export const JustGotWeekBonus: Story = {
  args: {
    status: {
      attendedToday: true,
      currentStreak: 7,
      nextBonus: { day: 14, point: 5 },
      monthPerfectPossible: false,
      days: streakDays(TODAY, 7),
      reward: { point: 6, bonuses: [{ kind: 'ATTENDANCE_WEEK', point: 5 }] },
    },
    stampedDay: TODAY,
    dailyStreak: 7,
  },
}

// 11월 말일에 한 달 개근 — 서버 합계 21P, 화면은 `+1P 출석 완료` · `한 달 개근 +20P`
export const MonthPerfect: Story = {
  args: {
    status: {
      attendedToday: true,
      currentStreak: 30,
      nextBonus: { day: 35, point: 5 },
      monthPerfectPossible: true,
      days: streakDays('2026-11-30', 14),
      reward: { point: 21, bonuses: [{ kind: 'ATTENDANCE_MONTH', point: 20 }] },
    },
    stampedDay: '2026-11-30',
    now: new Date('2026-11-30T12:00:00+09:00'),
    dailyStreak: 30,
  },
}

// 처음 오거나 끊긴 뒤 — 연속 0일, 오늘의 밸런스 연속 줄도 숨김
export const ZeroStreak: Story = {
  args: {
    status: {
      attendedToday: false,
      currentStreak: 0,
      nextBonus: { day: 7, point: 5 },
      monthPerfectPossible: false,
      days: [],
      reward: null,
    },
    dailyStreak: 0,
  },
}

// 포인트 자격이 없는 회원 — 0P 보상은 숨기고 버튼만 "오늘 출석 완료"
export const NoPointMember: Story = {
  args: {
    status: {
      attendedToday: true,
      currentStreak: 7,
      nextBonus: { day: 14, point: 5 },
      monthPerfectPossible: false,
      days: streakDays(TODAY, 7),
      reward: { point: 0, bonuses: [{ kind: 'ATTENDANCE_WEEK', point: 0 }] },
    },
    stampedDay: TODAY,
  },
}
