'use client'

import Link from 'next/link'
import Image from 'next/image'
import { Icon } from '@/components/ui/icon'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useRouter } from 'next/navigation'
import Header from '@/components/_shared/header'
import SectionHeader from '@/components/_shared/sectionHeader'
import EmptyState from '@/components/_shared/emptyState'
import HorizontalScroll from '@/components/_shared/horizontalScroll'
import BalanseVoteCard from '@/components/pages/balanse/balanseVoteCard'
import {
  fetchTrendingVotes,
  type TrendingVoteItem,
} from '@/api/pages/valanse/trendingVoteApi'
import { fetchVotes } from '@/api/pages/valanse/balanseListapi'
import { fetchDailyToday } from '@/api/dailyVote'
import type { Vote } from '@/types/balanse/vote'
import type { DailyVoteToday } from '@/types/dailyVote'
import { useReportedContent } from '@/hooks/utils/useReportedContent'
import { useAttendedToday } from '@/hooks/utils/useAttendedToday'
import AttendanceEntryLink from '@/components/_shared/attendanceEntryLink'
import NotificationEntryLink from '@/components/_shared/notificationEntryLink'
import HomeVoteCard from './homeVoteCard'
import TodayBalanceCard from './todayBalanceCard'
import YesterdayResultStrip from './yesterdayResultStrip'
import AttendanceSheet from './attendanceSheet'
import FortuneCard from './fortuneCard'
import RankingRewardDialog from './rankingRewardDialog'
import RankingCard from './rankingCard'
import { CATEGORIES } from '@/constants/category'
import { useAppDispatch } from '@/hooks/utils/useAppDispatch'
import { useAppSelector } from '@/hooks/utils/useAppSelector'
import { fetchProfileThunk } from '@/store/thunks/memberThunks'
import { getAccessToken } from '@/utils/tokenUtils'
import { clearPendingVote, peekPendingVote } from '@/utils/authRedirect'
import { cn } from '@/lib/utils'
import { DESKTOP_PAGE_WIDE } from '@/constants/layout'
import { EVENT_INQUIRY_FORM_URL } from '@/constants/url'

interface MainPageProps {
  /** 서버 조회 결과. undefined 면 서버 조회 실패 → 클라이언트에서 조회 */
  initialTrending?: TrendingVoteItem[]
  initialLatest?: Vote[]
  /** 오늘의 밸런스. null = 오늘 게임 없음, undefined = 서버 조회 실패 */
  initialDaily?: DailyVoteToday | null
}

/** 자정 경과 후 다시 조회할 때 재시도 간격(ms). 이 횟수만큼 시도하고 멈춘다 */
const EXPIRY_RETRY_DELAYS_MS = [5_000, 15_000, 60_000, 60_000, 60_000]

/** 다시 조회한 결과 */
type DailyRefetchResult =
  /** 받아서 반영함 (바뀐 게 없으면 카드는 그대로) */
  | { status: 'ok'; data: DailyVoteToday | null }
  /** 받았지만 이미 마감된 게임 (서버 교체 지연·기기 시계 차이) → 반영 안 함 */
  | { status: 'expired' }
  /** 조회 실패 */
  | { status: 'failed' }
  /** 더 나중에 시작한 조회가 있어 이 결과는 버림 */
  | { status: 'superseded' }

/** 카드를 새로 마운트해야 할 만큼 바뀌었는지 (게임·마감·내 참여·차단 여부) */
const isDailyChanged = (
  prev: DailyVoteToday | null,
  next: DailyVoteToday | null,
) => {
  if (!prev || !next) return prev !== next
  return (
    prev.voteId !== next.voteId ||
    prev.endsAt !== next.endsAt ||
    (prev.authorBlockedByMe ?? null) !== (next.authorBlockedByMe ?? null) ||
    JSON.stringify(prev.my ?? null) !== JSON.stringify(next.my ?? null)
  )
}

/** trending 항목을 목록 카드(BalanseVoteCard) 형태로 변환 */
const toVoteCardData = (item: TrendingVoteItem): Vote => ({
  id: item.voteId,
  title: item.title,
  content: item.content,
  category: item.category,
  // trending 응답에는 작성자 ID 가 없음 (카드에서 쓰지 않음)
  member_id: 0,
  nickname: item.createdBy,
  isBot: item.isBot,
  member_title: item.creatorTitle,
  created_at: item.createdAt,
  total_vote_count: item.totalParticipants,
  // trending 응답에는 전체 댓글 수가 없어 기간 내 댓글 반응 수로 표시
  total_comment_count: item.commentReactionCount,
  options: item.options.map((o) => ({ id: o.optionId, content: o.content })),
})

/**
 * 로그인 후 홈으로 돌아왔을 때, 비로그인 때 오늘 카드에서 고른 선택지를 꺼낸다.
 * 다른 투표의 pending 은 그 투표 페이지가 쓰도록 남겨 둔다.
 * 오늘 이미 참여했으면(my) 상세와 같이 버린다 — 다시 누르면 취소될 수 있어서
 */
const readPendingDailyVote = (daily: DailyVoteToday) => {
  const pending = peekPendingVote()
  if (!pending || pending.voteId !== daily.voteId) return null
  clearPendingVote()
  if (daily.my) return null
  if (!daily.options.some((o) => o.id === pending.optionId)) return null
  return pending
}

const MainPage = ({
  initialTrending,
  initialLatest,
  initialDaily,
}: MainPageProps) => {
  const [trending, setTrending] = useState<TrendingVoteItem[]>(
    initialTrending ?? [],
  )
  const [latest, setLatest] = useState<Vote[]>(initialLatest ?? [])
  const [daily, setDaily] = useState<DailyVoteToday | null>(
    initialDaily ?? null,
  )
  // 다시 조회한 결과가 바뀌었을 때만 올려 카드(key)를 새로 마운트 → 카드 내부 상태를 새 데이터로 초기화.
  // 마운트 직후 로그인 기준 첫 동기화는 올리지 않는다 (카드가 props 로 상태를 맞춤 → 다시 마운트되며 깜빡이지 않음)
  const [dailyVersion, setDailyVersion] = useState(0)
  // 로그인 기준 첫 조회가 끝났는지. 그 전엔 토큰 보유자에게 선택지 자리 스켈레톤 (globals.css data-daily-pending)
  const [dailySynced, setDailySynced] = useState(false)
  // 비교용 최신 daily (비동기 조회 결과를 반영할 때 렌더 시점 값이 아닌 최신 값과 비교)
  const dailyRef = useRef<DailyVoteToday | null>(initialDaily ?? null)
  // 가장 최근에 시작한 조회 번호. 늦게 도착한 이전 조회 결과는 버린다
  const requestSeqRef = useRef(0)
  // 마감 처리를 이미 시작한 endsAt. 같은 게임으로 다시 마감 콜백이 와도 재조회 루프를 만들지 않는다
  const handledEndsAtRef = useRef(new Set<string>())
  const expiryRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // 홈을 떠난 뒤 도착한 조회 결과는 버리고 재시도 타이머도 더 예약하지 않는다
  const mountedRef = useRef(false)
  // 비로그인 때 오늘 카드에서 고른 선택지 — 로그인 후 홈으로 돌아와 카드가 한 번 제출한다
  const [pendingDailyVote, setPendingDailyVote] = useState<{
    voteId: number
    optionId: number
  } | null>(null)
  // 출석 시트를 열어도 되는지: 로그인 후 pending 오늘 투표 확인이 끝났고 제출할 게 없을 때만 true
  // (제출 중인 투표 결과 위를 시트가 덮지 않게)
  const [attendanceSheetReady, setAttendanceSheetReady] = useState(false)
  // 투표 404 후 다시 조회해도 같은 게임이거나 없으면 이번 세션은 trending 히어로로 대체
  const [dailyUnavailable, setDailyUnavailable] = useState(false)
  // SSR·첫 클라이언트 렌더는 비로그인 기준 (hydration 불일치 방지). 마운트 후 토큰으로 판단
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const attendedToday = useAttendedToday(isLoggedIn)
  // 입상 축하 팝업이 출석 시트와 겹치지 않게: 오늘 미출석(false)을 한 번이라도 봤으면
  // 출석 시트가 더 열릴 일이 없다고 알려 올 때까지 기다린다 (출석하면 attendedToday 가 true 로
  // 바뀌어도 시트의 "출석 완료" 표시가 닫힐 때까지 기다려야 해서 래치로 둔다)
  const [sheetPossible, setSheetPossible] = useState(false)
  const [sheetSettled, setSheetSettled] = useState(false)
  useEffect(() => {
    if (attendedToday === false) setSheetPossible(true)
  }, [attendedToday])
  const handleSheetSettled = useCallback(() => setSheetSettled(true), [])
  // 출석 여부를 아직 모르면(null) 기다린다. 확정 후: 시트 가능성 있으면 settled, 없으면(true) 바로
  const rewardAllowed =
    attendanceSheetReady &&
    (sheetPossible || attendedToday === false
      ? sheetSettled
      : attendedToday === true)
  const { isReported } = useReportedContent()
  const dispatch = useAppDispatch()
  const profile = useAppSelector((state) => state.member.profile)
  const router = useRouter()

  // 예전 `/` 인증 분기 화면의 역할: 로그인했지만 프로필(온보딩) 미완료면 온보딩으로.
  // 화면은 막지 않고 백그라운드에서 확인
  useEffect(() => {
    if (!getAccessToken()) return
    let cancelled = false
    dispatch(fetchProfileThunk())
      .then((profile) => {
        // 응답 전에 홈을 떠났으면 이동하지 않음
        if (!cancelled && !profile) router.replace('/onboarding')
      })
      .catch(() => {
        // 조회 실패는 무시하고 공개 홈 유지. 토큰 무효(재발급 실패)는 authApi 인터셉터가
        // 토큰 삭제 후 /entry 로 보냄. 여기서 /entry 로 보내면 "로그인 없이 둘러보기"(→ /)와 왕복함
      })
    return () => {
      cancelled = true
    }
  }, [dispatch, router])

  /**
   * 오늘의 밸런스 다시 조회. 가장 최근 조회만 반영하고, 이미 마감된 게임은 반영하지 않는다.
   * 게임·마감·내 참여·차단 여부가 바뀌었을 때만 카드를 새로 마운트한다.
   */
  const refetchDaily = useCallback(
    async ({
      initialSync = false,
    }: { initialSync?: boolean } = {}): Promise<DailyRefetchResult> => {
      const seq = ++requestSeqRef.current
      let next: DailyVoteToday | null
      try {
        next = await fetchDailyToday()
      } catch {
        if (seq !== requestSeqRef.current) return { status: 'superseded' }
        // 실패해도 스켈레톤은 걷고 SSR(비로그인) 카드를 보여 준다
        setDailySynced(true)
        return { status: 'failed' }
      }
      if (!mountedRef.current || seq !== requestSeqRef.current) {
        return { status: 'superseded' }
      }
      setDailySynced(true)
      if (
        next &&
        (handledEndsAtRef.current.has(next.endsAt) ||
          Date.parse(next.endsAt) <= Date.now())
      ) {
        return { status: 'expired' }
      }
      const prev = dailyRef.current
      const changed = isDailyChanged(prev, next)
      dailyRef.current = next
      setDaily(next)
      // 첫 동기화에서 같은 게임이면 다시 마운트하지 않고 카드가 새 props(my 등)로 상태를 맞춘다
      const sameGame = !!prev && !!next && prev.voteId === next.voteId
      if (changed && !(initialSync && sameGame)) {
        setDailyVersion((v) => v + 1)
      }
      return { status: 'ok', data: next }
    },
    [],
  )

  const handlePendingVoteHandled = useCallback(
    () => setPendingDailyVote(null),
    [],
  )

  // 자정 경과: 새 게임을 받을 때까지 간격을 늘려 가며 재시도 (마감된 게임·실패면 다시, 최대 횟수 후 멈춤)
  const retryExpiry = useCallback(
    async (attempt: number) => {
      const result = await refetchDaily()
      if (!mountedRef.current) return
      if (result.status !== 'expired' && result.status !== 'failed') return
      const delay = EXPIRY_RETRY_DELAYS_MS[attempt]
      if (delay === undefined) return
      expiryRetryTimerRef.current = setTimeout(
        () => void retryExpiry(attempt + 1),
        delay,
      )
    },
    [refetchDaily],
  )

  const handleDailyExpire = useCallback(
    (expiredEndsAt: string) => {
      // 같은 마감은 한 번만 처리 (재시도는 retryExpiry 가 이어서 함)
      if (handledEndsAtRef.current.has(expiredEndsAt)) return
      handledEndsAtRef.current.add(expiredEndsAt)
      if (expiryRetryTimerRef.current) clearTimeout(expiryRetryTimerRef.current)
      void retryExpiry(0)
    },
    [retryExpiry],
  )

  // 홈을 떠나면 예약된 재시도 취소 (Strict 모드 재마운트를 위해 마운트 때 다시 true)
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      if (expiryRetryTimerRef.current) clearTimeout(expiryRetryTimerRef.current)
    }
  }, [])

  // 클라이언트 이동 시엔 인라인 스크립트가 안 돌므로 페인트 전에 토큰 여부를 다시 반영 (스켈레톤 CSS 기준)
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute(
      'data-has-token',
      Boolean(getAccessToken()),
    )
  }, [])

  // 로그인 상태면 내 참여 정보(my)·차단 여부를 채우려고, SSR 이 실패했으면 비어 있어서 다시 조회
  useEffect(() => {
    const loggedIn = !!getAccessToken()
    setIsLoggedIn(loggedIn)
    if (!loggedIn && initialDaily !== undefined) {
      setDailySynced(true)
      setAttendanceSheetReady(true)
      return
    }
    void refetchDaily({ initialSync: true })
      .then((result) => {
        // 로그인 기준 오늘 게임(my 포함)을 반영한 뒤에 pending vote 를 카드로 넘긴다
        const pending =
          loggedIn && result.status === 'ok' && result.data
            ? readPendingDailyVote(result.data)
            : null
        if (pending) setPendingDailyVote(pending)
        setAttendanceSheetReady(!pending)
      })
      .catch(() => setAttendanceSheetReady(true))
  }, [initialDaily, refetchDaily])

  // 투표가 404 = 오늘 게임이 삭제·교체됨. 새 게임이 없으면(같은 게임·없음·마감·실패) trending 으로 대체
  const handleDailyStale = async (staleVoteId: number) => {
    const result = await refetchDaily()
    if (result.status === 'superseded') return
    if (
      result.status !== 'ok' ||
      !result.data ||
      result.data.voteId === staleVoteId
    ) {
      setDailyUnavailable(true)
    }
  }

  // 내가 신고한 투표는 관리자 처리 전까지 목록에서 아예 감춘다
  const featured = trending[0] ?? null
  const visibleFeatured =
    featured && !isReported('VOTE', featured.voteId) ? featured : null
  const visibleLatest = latest.filter((v) => !isReported('VOTE', v.id))

  // 차단한 작성자의 게임·신고한 게임이면 오늘의 밸런스 대신 trending 히어로
  const visibleDaily =
    daily &&
    !dailyUnavailable &&
    daily.authorBlockedByMe !== true &&
    !isReported('VOTE', daily.voteId)
      ? daily
      : null
  // 오늘의 밸런스 아래 작은 카드: 오늘 게임과 겹치지 않는 trending 최상위
  const subTrending = visibleDaily
    ? (trending.find(
        (v) =>
          v.voteId !== visibleDaily.voteId && !isReported('VOTE', v.voteId),
      ) ?? null)
    : null

  useEffect(() => {
    if (initialTrending === undefined) {
      fetchTrendingVotes(7)
        .then((res) => setTrending(res?.votes ?? []))
        .catch(() => {})
    }
    if (initialLatest === undefined) {
      fetchVotes({ category: 'ALL', sort: 'latest', size: 3 })
        .then((data) => setLatest(data.votes))
        .catch(() => {})
    }
  }, [initialTrending, initialLatest])

  return (
    <div
      className={cn(
        'flex min-h-screen flex-col bg-card pb-24 lg:gap-ds-6',
        DESKTOP_PAGE_WIDE,
      )}
    >
      {/* PC 에서는 상단 GNB 에 로고가 있어 숨김 */}
      <Header
        className="lg:hidden"
        leading={
          <Image
            src="/assets/logo.svg"
            alt="Valanse"
            width={28}
            height={26}
            priority
          />
        }
        // 출석 아이콘은 로그인만, 알림 벨은 앱에서만 — 둘 다 마운트 후에 그려 SSR 마크업을 같게 유지
        trailing={
          <div className="flex items-center">
            <NotificationEntryLink />
            {isLoggedIn ? (
              <AttendanceEntryLink attended={attendedToday} />
            ) : null}
          </div>
        }
      />

      {/* 로그인 + 오늘 미출석이면 마운트 후 0.8초 뒤 출석 시트 (하루 1회) */}
      <AttendanceSheet
        isLoggedIn={isLoggedIn}
        attendedToday={attendedToday}
        ready={attendanceSheetReady}
        onSettled={handleSheetSettled}
      />

      {/* 지난주 입상자 축하 팝업. 출석 시트가 뜰 예정이면 그 시트가 닫힌 뒤에 */}
      <RankingRewardDialog
        isLoggedIn={isLoggedIn}
        allowed={rewardAllowed}
        afterSheet={sheetPossible || attendedToday === false}
      />

      {/* 모바일은 로고 헤더뿐이라 화면에 숨기고, PC 에선 소개 문구로 노출 */}
      <div className="sr-only lg:not-sr-only lg:flex lg:flex-col lg:gap-ds-1">
        <h1 className="typo-heading-03 text-foreground">
          밸런스게임, 둘 중 하나를 골라보세요
        </h1>
        <p className="typo-body-b-01 text-brand-gray-200">
          지금 뜨고 있는 질문에 투표하고 다른 사람들의 선택을 확인해 보세요.
        </p>
      </div>

      {/* PC: 오늘의 밸런스(또는 뜨고 있는 밸런스) | 카테고리 2단 */}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-ds-6">
        <section className="flex flex-col gap-3 px-4 pt-4 lg:rounded-2xl lg:bg-card lg:p-ds-6 lg:shadow-[0_0_4px_rgba(0,0,0,0.06)]">
          {visibleDaily ? (
            <>
              {/* 오늘의 밸런스 + 어제의 결과 + 작은 뜨고 있는 밸런스 */}
              <SectionHeader title="오늘의 밸런스" moreHref="/today" />
              <TodayBalanceCard
                key={`${visibleDaily.voteId}:${dailyVersion}`}
                data={visibleDaily}
                streak={visibleDaily.myStreak}
                isLoggedIn={isLoggedIn}
                syncing={!dailySynced}
                onExpire={() => handleDailyExpire(visibleDaily.endsAt)}
                onStale={() => void handleDailyStale(visibleDaily.voteId)}
                pendingOptionId={
                  pendingDailyVote?.voteId === visibleDaily.voteId
                    ? pendingDailyVote.optionId
                    : null
                }
                onPendingVoteHandled={handlePendingVoteHandled}
              />
              {visibleDaily.yesterday && (
                <YesterdayResultStrip summary={visibleDaily.yesterday} />
              )}
              <FortuneCard
                mbti={profile?.mbti}
                profileLoaded={profile !== null}
                isLoggedIn={isLoggedIn}
                daily={visibleDaily}
              />
              <RankingCard key="ranking-card" isLoggedIn={isLoggedIn} />
              {subTrending && (
                <div className="mt-3 flex flex-col gap-3">
                  <SectionHeader
                    title="뜨고 있는 밸런스"
                    moreHref="/balanse?sort=popular"
                  />
                  <BalanseVoteCard data={toVoteCardData(subTrending)} />
                </div>
              )}
            </>
          ) : (
            <>
              {/* 뜨고 있는 밸런스 */}
              <SectionHeader
                title="뜨고 있는 밸런스"
                moreHref="/balanse?sort=popular"
              />
              {visibleFeatured ? (
                <HomeVoteCard data={visibleFeatured} />
              ) : (
                <EmptyState text="아직 인기 밸런스가 없어요" />
              )}
              <FortuneCard
                mbti={profile?.mbti}
                profileLoaded={profile !== null}
                isLoggedIn={isLoggedIn}
                daily={null}
              />
              <RankingCard key="ranking-card" isLoggedIn={isLoggedIn} />
            </>
          )}
        </section>

        {/* 이런 주제는 어때요? */}
        <section className="mt-6 flex flex-col gap-3 border-b-8 border-brand-gray-50 bg-card py-5 lg:mt-0 lg:self-start lg:rounded-2xl lg:border-b-0 lg:p-ds-6 lg:shadow-[0_0_4px_rgba(0,0,0,0.06)]">
          <div className="px-4 lg:px-0">
            <SectionHeader title="이런 주제는 어때요?" moreHref="/topics" />
          </div>
          <HorizontalScroll
            shadowClassName="lg:hidden"
            className="flex gap-4 px-4 lg:grid lg:grid-cols-3 lg:gap-ds-4 lg:px-0"
          >
            {CATEGORIES.map((c) => (
              <Link
                key={c.param}
                href={`/balanse?category=${c.param}`}
                className="flex shrink-0 flex-col items-center gap-2 transition-transform duration-300 active:scale-95"
              >
                <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-gray-50">
                  <Icon icon={c.icon} width={32} aria-hidden />
                </span>
                <span className="typo-title-03 text-foreground">{c.label}</span>
              </Link>
            ))}
          </HorizontalScroll>
          <a
            href={EVENT_INQUIRY_FORM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="typo-body-c-02 flex items-center gap-1 px-4 text-brand-gray-100 hover:text-foreground lg:px-0"
          >
            MT·워크숍용 게임 세트가 필요하세요? 문의하기
            <Icon icon="mingcute:right-line" width={14} aria-hidden />
          </a>
        </section>
      </div>

      {/* 올라오고 있는 밸런스 */}
      <section className="mt-4 flex flex-col gap-3 px-4 lg:mt-0 lg:px-0">
        <SectionHeader title="올라오고 있는 밸런스" moreHref="/balanse" />
        {visibleLatest.length === 0 ? (
          <EmptyState text="아직 올라온 밸런스가 없어요" />
        ) : (
          <div className="flex flex-col gap-3 lg:grid lg:grid-cols-3 lg:gap-ds-4">
            {/* 카드별 등장 애니메이션은 두지 않는다 (페이지 전환 애니메이션과 겹쳐 탭 이동마다 깜빡임) */}
            {visibleLatest.map((v) => (
              <div key={v.id}>
                <BalanseVoteCard data={v} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

export default MainPage
