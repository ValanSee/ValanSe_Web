import type { Meta, StoryObj } from '@storybook/nextjs'
import type {
  LastWeekWinners,
  WeeklyRankEntry,
  WeeklyRanking,
} from '@/types/ranking'
import { RankingView } from './rankingPage'
import type { MyRankState } from './myRankBar'

// 스토리는 기기 날짜와 상관없이 같은 시각을 그린다 (목요일 KST 정오 → 4일 남음)
const NOW = new Date('2026-12-03T12:00:00+09:00')

const NICKNAMES = [
  '밸런스장인',
  '오늘도투표',
  '짜장vs짬뽕',
  '고민많은고양이',
  '아주아주긴닉네임을가진사람입니다정말로',
  '새벽세시',
  '나야나',
  '민초단',
  '부먹파',
  '찍먹파',
  '주말엔등산',
  '커피두잔',
  '판교개발자',
  '퇴근하고싶다',
  '여름이좋아',
  '겨울이좋아',
  '강아지파',
  '고양이파',
  '라면한그릇',
  '마지막주자',
]

const TITLES: (string | null)[] = ['주간 1위', null, '밸런스 고수', null]

/** 20명 목록. 포인트는 순위대로 줄어든다 */
const TOP: WeeklyRankEntry[] = NICKNAMES.map((nickname, i) => ({
  rank: i + 1,
  nickname,
  titleName: TITLES[i % TITLES.length],
  points: 1280 - i * 55,
}))

const RANKING: WeeklyRanking = {
  weekStart: '2026-11-30',
  weekEnd: '2026-12-06',
  endsAt: '2026-12-07T00:00:00+09:00',
  top: TOP,
  me: null,
}

const LAST_WEEK: LastWeekWinners = {
  weekStart: '2026-11-23',
  me: null,
  winners: [
    { rank: 1, nickname: '밸런스장인', points: 1530, rewardPoint: 100 },
    { rank: 2, nickname: '새벽세시', points: 1210, rewardPoint: 50 },
    { rank: 3, nickname: '민초단', points: 990, rewardPoint: 30 },
  ],
}

interface FrameProps {
  ranking: WeeklyRanking
  lastWeek: LastWeekWinners | null
  myRank: MyRankState
  now?: Date | null
}

/** 페이지와 같은 여백으로 본문만 그린다 */
function RankingFrame({ ranking, lastWeek, myRank, now = NOW }: FrameProps) {
  return (
    <div className="mx-auto flex max-w-sm flex-col bg-card px-4 pt-2">
      <RankingView
        ranking={ranking}
        lastWeek={lastWeek}
        myRank={myRank}
        now={now}
        onLogin={() => {}}
      />
    </div>
  )
}

const meta = {
  title: 'Pages/Ranking/RankingPage',
  component: RankingFrame,
  parameters: { nextjs: { appDirectory: true } },
} satisfies Meta<typeof RankingFrame>

export default meta
type Story = StoryObj<typeof meta>

// 20명 · 나 7위 → 7위 줄 강조 + 아래 고정 바 `나 7위 · 950P`
export const Default: Story = {
  args: {
    ranking: { ...RANKING, me: { rank: 7, points: TOP[6].points } },
    lastWeek: LAST_WEEK,
    myRank: { kind: 'member', me: { rank: 7, points: TOP[6].points } },
  },
}

// 나 34위 — 목록엔 없고 아래 고정 바에만
export const MeOutsideTop: Story = {
  args: {
    ranking: { ...RANKING, me: { rank: 34, points: 120 } },
    lastWeek: LAST_WEEK,
    myRank: { kind: 'member', me: { rank: 34, points: 120 } },
  },
}

// 로그인했지만 이번 주 0P — 순위 대신 안내
export const MeZero: Story = {
  args: {
    ranking: { ...RANKING, me: { rank: null, points: 0 } },
    lastWeek: LAST_WEEK,
    myRank: { kind: 'member', me: { rank: null, points: 0 } },
  },
}

// 비로그인 — 내 순위 자리에 로그인 유도
export const Guest: Story = {
  args: {
    ranking: RANKING,
    lastWeek: LAST_WEEK,
    myRank: { kind: 'guest' },
  },
}

// 이번 주 아직 아무도 포인트를 모으지 않음 · 마지막 날(일요일) → `오늘 마감`
export const Empty: Story = {
  args: {
    ranking: { ...RANKING, top: [], me: { rank: null, points: 0 } },
    lastWeek: LAST_WEEK,
    myRank: { kind: 'member', me: { rank: null, points: 0 } },
    now: new Date('2026-12-06T18:00:00+09:00'),
  },
}

// 지난주 정산 전(빈 배열) → 지난주 영역 숨김
export const NoLastWeek: Story = {
  args: {
    ranking: { ...RANKING, me: { rank: 7, points: TOP[6].points } },
    lastWeek: { weekStart: '2026-11-23', winners: [], me: null },
    myRank: { kind: 'member', me: { rank: 7, points: TOP[6].points } },
  },
}

// SSR·첫 렌더 — 남은 날 없이 날짜만, 내 순위 자리는 스켈레톤
export const BeforeMount: Story = {
  args: {
    ranking: RANKING,
    lastWeek: LAST_WEEK,
    myRank: { kind: 'pending' },
    now: null,
  },
}
