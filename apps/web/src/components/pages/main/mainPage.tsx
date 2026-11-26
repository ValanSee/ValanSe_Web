'use client'

import Link from 'next/link'
import Image from 'next/image'
import { Icon } from '@/components/ui/icon'
import { useCallback, useEffect, useState } from 'react'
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
import HomeVoteCard from './homeVoteCard'
import TodayBalanceCard from './todayBalanceCard'
import YesterdayResultStrip from './yesterdayResultStrip'
import { CATEGORIES } from '@/constants/category'
import { useAppDispatch } from '@/hooks/utils/useAppDispatch'
import { fetchProfileThunk } from '@/store/thunks/memberThunks'
import { getAccessToken } from '@/utils/tokenUtils'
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

/** trending 항목을 목록 카드(BalanseVoteCard) 형태로 변환 */
const toVoteCardData = (item: TrendingVoteItem): Vote => ({
  id: item.voteId,
  title: item.title,
  content: item.content,
  category: item.category,
  // trending 응답에는 작성자 ID 가 없음 (카드에서 쓰지 않음)
  member_id: 0,
  nickname: item.createdBy,
  member_title: item.creatorTitle,
  created_at: item.createdAt,
  total_vote_count: item.totalParticipants,
  // trending 응답에는 전체 댓글 수가 없어 기간 내 댓글 반응 수로 표시
  total_comment_count: item.commentReactionCount,
  options: item.options.map((o) => ({ id: o.optionId, content: o.content })),
})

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
  // 다시 조회할 때마다 올려 카드(key)를 새로 마운트 → 카드 내부 상태를 새 데이터로 초기화
  const [dailyVersion, setDailyVersion] = useState(0)
  // 투표 404 후 다시 조회해도 같은 게임이거나 없으면 이번 세션은 trending 히어로로 대체
  const [dailyUnavailable, setDailyUnavailable] = useState(false)
  // SSR·첫 클라이언트 렌더는 비로그인 기준 (hydration 불일치 방지). 마운트 후 토큰으로 판단
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const { isReported } = useReportedContent()
  const dispatch = useAppDispatch()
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

  /** 오늘의 밸런스 다시 조회. 성공하면 교체 후 결과, 실패하면 undefined */
  const refetchDaily = useCallback(async () => {
    try {
      const next = await fetchDailyToday()
      setDaily(next)
      setDailyVersion((v) => v + 1)
      return next
    } catch {
      return undefined
    }
  }, [])

  // 로그인 상태면 내 참여 정보(my)·차단 여부를 채우려고, SSR 이 실패했으면 비어 있어서 다시 조회
  useEffect(() => {
    const loggedIn = !!getAccessToken()
    setIsLoggedIn(loggedIn)
    if (loggedIn || initialDaily === undefined) void refetchDaily()
  }, [initialDaily, refetchDaily])

  // 투표가 404 = 오늘 게임이 삭제·교체됨. 새 게임이 없으면(같은 게임·없음·실패) trending 으로 대체
  const handleDailyStale = async (staleVoteId: number) => {
    const next = await refetchDaily()
    if (!next || next.voteId === staleVoteId) setDailyUnavailable(true)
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
                isLoggedIn={isLoggedIn}
                onExpire={() => void refetchDaily()}
                onStale={() => void handleDailyStale(visibleDaily.voteId)}
              />
              {visibleDaily.yesterday && (
                <YesterdayResultStrip summary={visibleDaily.yesterday} />
              )}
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
            </>
          )}
        </section>

        {/* 이런 주제는 어때요? */}
        <section className="mt-6 flex flex-col gap-3 border-b-8 border-brand-gray-50 bg-card py-5 lg:mt-0 lg:rounded-2xl lg:border-b-0 lg:p-ds-6 lg:shadow-[0_0_4px_rgba(0,0,0,0.06)]">
          <div className="px-4 lg:px-0">
            <SectionHeader title="이런 주제는 어때요?" moreHref="/topics" />
          </div>
          <HorizontalScroll
            shadowClassName="lg:hidden"
            className="flex gap-4 px-4 lg:grid lg:grid-cols-3 lg:gap-ds-4 lg:px-0"
          >
            {CATEGORIES.map((c, index) => (
              <Link
                key={c.param}
                href={`/balanse?category=${c.param}`}
                style={{ animationDelay: `${index * 50}ms` }}
                className="flex shrink-0 flex-col items-center gap-2 transition-transform duration-300 animate-in fade-in slide-in-from-bottom-2 fill-mode-both active:scale-95"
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
            {visibleLatest.map((v, index) => (
              <div
                key={v.id}
                className="duration-300 animate-in fade-in slide-in-from-bottom-2 fill-mode-both"
                style={{ animationDelay: `${index * 60}ms` }}
              >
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
