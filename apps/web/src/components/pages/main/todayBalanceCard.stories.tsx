import { useEffect, useState, type ComponentProps } from 'react'
import type { Meta, StoryObj } from '@storybook/nextjs'
import { fn } from 'storybook/test'
import type { DailyVoteToday } from '@/types/dailyVote'
import TodayBalanceCard from './todayBalanceCard'

const OPTION_A = 101
const OPTION_B = 102

const base: DailyVoteToday = {
  date: '2026-11-26',
  endsAt: '2026-11-27T00:00:00+09:00',
  voteId: 999,
  question: '평생 여름만 살기 vs 평생 겨울만 살기',
  options: [
    { id: OPTION_A, label: 'A', content: '여름' },
    { id: OPTION_B, label: 'B', content: '겨울' },
  ],
  todayACount: 51,
  todayBCount: 49,
  my: null,
}

type CardProps = ComponentProps<typeof TodayBalanceCard>

/** 렌더 시점 기준으로 endsAt 을 한 번만 정한다 (재렌더돼도 카운트다운이 다시 시작되지 않게) */
function CardFrame({ endsInMs, ...props }: CardProps & { endsInMs: number }) {
  const [endsAt] = useState(() =>
    new Date(Date.now() + endsInMs).toISOString(),
  )
  return (
    <div className="max-w-sm p-4">
      <TodayBalanceCard {...props} data={{ ...props.data, endsAt }} />
    </div>
  )
}

const THREE_HOURS = (3 * 60 * 60 + 12 * 60 + 5) * 1000

const meta = {
  title: 'Pages/Main/TodayBalanceCard',
  component: TodayBalanceCard,
  // useVoteAction 이 next/navigation 라우터를 쓰므로 app router 모킹
  parameters: { nextjs: { appDirectory: true } },
  args: { data: base, isLoggedIn: true, onExpire: fn(), onStale: fn() },
  render: (args) => <CardFrame {...args} endsInMs={THREE_HOURS} />,
} satisfies Meta<typeof TodayBalanceCard>

export default meta
type Story = StoryObj<typeof meta>

// ③ 비로그인 — 누르면 로그인으로
export const Guest: Story = { args: { isLoggedIn: false } }

export const NoVotesYet: Story = {
  args: { data: { ...base, todayACount: 0, todayBCount: 0 } },
}

// ① 로그인 · 투표 전
export const CloseRace: Story = {}

export const Leading: Story = {
  args: { data: { ...base, todayACount: 70, todayBCount: 30 } },
}

// 받침 없는 선택지가 앞설 때 조사 '가' (바다가)
export const LeadingNoBatchim: Story = {
  args: {
    data: {
      ...base,
      question: '평생 산에서 살기 vs 평생 바다에서 살기',
      options: [
        { id: OPTION_A, label: 'A', content: '산' },
        { id: OPTION_B, label: 'B', content: '바다' },
      ],
      todayACount: 30,
      todayBCount: 70,
    },
  },
}

// ② 투표 직후 (+3P 받음)
export const JustVoted: Story = {
  args: {
    initialState: {
      selectedOptionId: OPTION_A,
      rewardState: 'justRewarded',
      tally: { aCount: 52, bCount: 48 },
    },
  },
}

export const AlreadyParticipated: Story = {
  args: {
    data: {
      ...base,
      todayACount: 40,
      todayBCount: 60,
      my: {
        firstOptionId: OPTION_A,
        currentOptionId: OPTION_A,
        participationPoint: 3,
      },
    },
  },
}

// 투표했다가 취소 — 선택은 없지만 오늘 참여는 완료
export const VotedThenCancelled: Story = {
  args: {
    data: {
      ...base,
      my: {
        firstOptionId: OPTION_B,
        currentOptionId: null,
        participationPoint: 3,
      },
    },
  },
}

// 5초 뒤 00:00:00 에서 멈추고 onExpire 가 한 번 호출된다
export const AlmostMidnight: Story = {
  render: (args) => <CardFrame {...args} endsInMs={5000} />,
}

const OPTION_A_MY = {
  firstOptionId: OPTION_A,
  currentOptionId: OPTION_A,
  participationPoint: 3,
}

// 연속 5일째 — 다음 보상(7일)까지 2일
export const Streak5: Story = {
  args: {
    data: { ...base, my: OPTION_A_MY },
    streak: {
      current: 5,
      participatedToday: true,
      next: { day: 7, point: 10, titleName: '꾸준한 밸런서' },
      rewarded: [],
    },
  },
}

// 방금 7일 달성 — 달성 칩(+칭호)
export const StreakReached7: Story = {
  args: {
    initialState: {
      selectedOptionId: OPTION_A,
      rewardState: 'justRewarded',
      tally: { aCount: 52, bCount: 48 },
      streak: {
        current: 7,
        participatedToday: true,
        next: { day: 30, point: 30, titleName: '밸런스 개근상' },
        rewarded: [{ kind: 'DAILY_VOTE_7', point: 10, titleName: '꾸준한 밸런서' }],
      },
    },
  },
}

// 연속 0일 / 비로그인 myStreak 없음 — 줄 숨김
export const NoStreak: Story = {
  args: {
    streak: { current: 0, participatedToday: false, next: null, rewarded: [] },
  },
}

/** 마운트 뒤 재조회로 streak prop 이 늦게 도착하는 경우 (SSR 비로그인 → 로그인 재조회) */
function LateStreakFrame(props: CardProps & { endsInMs: number }) {
  const [streak, setStreak] = useState<CardProps['streak']>(null)
  useEffect(() => {
    const t = setTimeout(
      () =>
        setStreak({
          current: 4,
          participatedToday: false,
          next: { day: 7, point: 10, titleName: '꾸준한 밸런서' },
          rewarded: [],
        }),
      1500,
    )
    return () => clearTimeout(t)
  }, [])
  return <CardFrame {...props} streak={streak} />
}

// 처음엔 줄이 없다가 1.5초 뒤 `4일 연속 · 다음 보상까지 3일` 이 나타난다
export const StreakArrivesAfterMount: Story = {
  render: (args) => <LateStreakFrame {...args} endsInMs={THREE_HOURS} />,
}
