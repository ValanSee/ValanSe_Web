'use client'
import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  useParams,
  usePathname,
  useRouter,
  useSearchParams,
} from 'next/navigation'
import { authApi } from '@/api/instance/authApi'
import FriendCompare from '@/components/pages/poll/friendCompare'
import PollCard, {
  type VoteChangeResult,
} from '@/components/pages/poll/pollCard'
import PreviewCommentCard from '@/components/pages/poll/Comment/previewCommentCard'
import CommentDetail from '@/components/pages/poll/Comment/commentDetail'
import CommentInput from '@/components/pages/poll/Comment/commentInput'
import {
  fetchBestComment,
  fetchComments,
  BestComment,
  Comment,
} from '@/api/comment/commentApi'
import VoteChart from '@/components/pages/poll/statistics/statisics'
import Link from 'next/link'
import Header from '@/components/_shared/header'
import Loading from '@/components/_shared/loading'
import MoreMenu from '@/components/_shared/moreMenu'
import ShareButton, { shareLink } from '@/components/_shared/shareButton'
import { Button, buttonVariants } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { SITE_URL } from '@/constants/seo'
import { useAppSelector } from '@/hooks/utils/useAppSelector'
import { useReportAction } from '@/hooks/utils/useReportAction'
import { useBlockAction } from '@/hooks/utils/useBlockAction'
import { buildCurrentReturnPath } from '@/utils/authRedirect'
import { getAccessToken } from '@/utils/tokenUtils'
import { anonHeaders } from '@/utils/anonId'
import type {
  PollCommentsInitial,
  PollDetail,
} from '@/api/pages/poll/pollDetailServer'
import { cn } from '@/lib/utils'
import { DESKTOP_PAGE_COLUMN, DESKTOP_PAGE_WIDE } from '@/constants/layout'
import { getCategoryMeta } from '@/constants/category'
import {
  compareMatch,
  myPickLine,
  mySharePickText,
  parseFromLabel,
  withFromParam,
} from '@/utils/shareCompare'
import { trackEvent } from '@/lib/analytics'

interface PollDetailPageProps {
  /** 서버에서 비로그인으로 조회한 상세. 실패 시 null → 기존처럼 클라이언트에서 조회 */
  initialData: PollDetail | null
  /** 서버에서 조회한 베스트 댓글 · 댓글 첫 페이지. 실패한 항목은 null → 클라이언트 조회 결과로 채움 */
  initialComments?: PollCommentsInitial
  /** PC 사이드바 (서버 컴포넌트를 Suspense 로 감싼 슬롯). 없으면 미노출 */
  sidebar?: React.ReactNode
  /** 모바일 하단 같은 카테고리 목록 (서버 컴포넌트를 Suspense 로 감싼 슬롯). PC 는 사이드바가 대신함 */
  related?: React.ReactNode
}

export default function PollDetailPage({
  initialData,
  initialComments,
  sidebar,
  related,
}: PollDetailPageProps) {
  return (
    <Suspense fallback={<Loading />}>
      <PollDetailContent
        initialData={initialData}
        initialComments={initialComments}
        sidebar={sidebar}
        related={related}
      />
    </Suspense>
  )
}

function PollDetailContent({
  initialData,
  initialComments,
  sidebar,
  related,
}: PollDetailPageProps) {
  const { id } = useParams<{ id: string }>()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const postLoginReturnPath = buildCurrentReturnPath(pathname, searchParams)
  const [data, setData] = useState<PollDetail | null>(initialData)
  const [bestComment, setBestComment] = useState<BestComment | null>(
    initialComments?.best ?? null,
  )
  const [comments, setComments] = useState<Comment[]>(
    initialComments?.comments ?? [],
  )
  const [loading, setLoading] = useState(!initialData)
  // 로그인 기준 재조회 완료 여부(성공·실패 무관). SSR 데이터만 있을 땐 false
  const [synced, setSynced] = useState(!initialData)
  // 로그인 기준 상세 조회 성공 여부. pending vote 자동 제출은 이때만 허용
  const [detailSynced, setDetailSynced] = useState(!initialData)
  const [error, setError] = useState<string | null>(null)
  const [showStats, setShowStats] = useState(false)
  // 토큰은 localStorage 라 서버·첫 렌더는 false(잠그지 않음) → 마운트 뒤 effect 에서 확정 (hydration 일치)
  const [statsLocked, setStatsLocked] = useState(false)
  useEffect(() => {
    setStatsLocked(!getAccessToken())
  }, [data?.hasVoted])
  // 통계 차트용 선택지. 참조가 바뀌면 차트가 재조회하므로 memo
  const statOptions = useMemo(
    () =>
      (data?.options ?? []).map((opt) => ({
        label: opt.label,
        content: opt.content,
      })),
    [data?.options],
  )
  const router = useRouter()

  // 공유 링크의 친구 선택(?from=A~D). 선택지 라벨에 없으면 null
  const from = parseFromLabel(
    searchParams.get('from'),
    (data?.options ?? []).map((o) => o.label),
  )
  // handleVoteChange 를 안정적으로 유지하면서 최신 from·선택지를 읽기 위한 ref
  const compareRef = useRef({ from, options: data?.options ?? [] })
  useEffect(() => {
    compareRef.current = { from, options: data?.options ?? [] }
  })
  // 공유 링크 도착 이벤트는 마운트당 1번
  const landingTracked = useRef(false)
  // 비교 이벤트도 마운트당 1번 (취소 후 재투표·A→B 전환 중복 방지)
  const compareTracked = useRef(false)
  const voteIdForLanding = data?.voteId
  useEffect(() => {
    if (landingTracked.current || !from || voteIdForLanding === undefined)
      return
    landingTracked.current = true
    trackEvent('share_landing', { vote_id: voteIdForLanding, from })
  }, [from, voteIdForLanding])

  // 투표·취소 결과를 부모 데이터에 반영 (결과 차트 · 내 선택 · 공유 문구용)
  const handleVoteChange = useCallback(
    (result: VoteChangeResult) => {
      // 이 페이지에서 투표가 성사된 순간만 비교 이벤트 (취소·이미 투표한 채 진입은 제외)
      const { from: friendPick, options } = compareRef.current
      if (result.voted && friendPick) {
        const mine =
          options.find((o) => o.optionId === result.votedOptionId)?.label ??
          null
        const match = compareMatch(friendPick, mine)
        if (match && !compareTracked.current) {
          compareTracked.current = true
          trackEvent('share_compare', {
            vote_id: id ? Number(id) : undefined,
            match,
          })
        }
      }
      setData((prev) => {
        if (!prev) return prev
        const counts = new Map(
          result.optionCounts.map((o) => [o.optionId, o.voteCount]),
        )
        return {
          ...prev,
          hasVoted: result.voted,
          votedOptionLabel: result.voted
            ? (prev.options.find((o) => o.optionId === result.votedOptionId)
                ?.label ?? null)
            : null,
          totalVoteCount: result.totalVoteCount,
          options: prev.options.map((o) => ({
            ...o,
            voteCount: counts.get(o.optionId) ?? o.voteCount,
          })),
        }
      })
    },
    [id],
  )

  // 본인 게시글 여부 파악을 위한 profile 조회
  const profile = useAppSelector((state) => state.member.profile)

  const { openReport, reportUi } = useReportAction({
    returnPath: postLoginReturnPath,
  })

  // 작성자를 차단하면 이 게시글도 바로 가린다 (목록에서는 서버가 제외)
  const [authorBlocked, setAuthorBlocked] = useState(false)
  const { openBlock, blockUi } = useBlockAction({
    returnPath: postLoginReturnPath,
    onBlocked: () => setAuthorBlocked(true),
  })

  // 클라이언트 이동 시엔 인라인 스크립트가 안 돌므로 페인트 전에 토큰 여부를 다시 반영
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute(
      'data-has-token',
      Boolean(getAccessToken()),
    )
  }, [])

  // URL 파라미터에서 출처 확인
  const source = searchParams.get('source')

  useEffect(() => {
    if (!id) return

    const fetchAll = async () => {
      // 서버 데이터가 있으면 로딩 화면 없이 hasVoted 등 로그인 기준 값만 갱신
      if (!initialData) setLoading(true)

      // 댓글 실패가 상세 응답까지 버리지 않도록 분리
      const [detailRes, bestRes, commentsRes] = await Promise.allSettled([
        authApi.get<PollDetail>(`/votes/${id}`, { headers: anonHeaders() }),
        fetchBestComment(id),
        fetchComments(id),
      ])

      if (detailRes.status === 'fulfilled') {
        setData(detailRes.value.data)
        setDetailSynced(true)
      } else if (!initialData) {
        setError('투표 정보를 불러오지 못했습니다.')
      }
      if (bestRes.status === 'fulfilled') setBestComment(bestRes.value)
      if (commentsRes.status === 'fulfilled')
        setComments(commentsRes.value.comments)

      setLoading(false)
      // 재조회 실패 시에도 SSR 데이터로 수동 조작은 가능하게
      setSynced(true)
    }

    fetchAll()
  }, [id, initialData])

  const refetchComments = useCallback(async () => {
    if (!id) return
    try {
      const r = await fetchComments(id)
      setComments(r.comments)
    } catch (e) {
      console.error('댓글 새로고침 실패:', e)
    }
  }, [id])

  const handleBackClick = () => {
    if (source === 'create') {
      router.push('/')
    } else {
      router.back()
    }
  }

  if (loading) return <Loading />
  if (error)
    return (
      <div
        className={cn(
          'flex min-h-screen flex-col bg-card',
          DESKTOP_PAGE_COLUMN,
        )}
      >
        <Header
          title="밸런스 게임"
          showBackButton
          bgGray={true}
          onBackClick={handleBackClick}
        />
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-4 text-center">
          <p className="typo-heading-04 text-destructive">⚠️</p>
          <p className="typo-title-02 text-brand-gray-200">{error}</p>
          <p className="typo-body-c-01 text-brand-gray-100">
            다시 시도해주세요
          </p>
        </div>
      </div>
    )
  if (!data) return null

  if (authorBlocked)
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-ds-4 bg-background px-5 text-center">
        <p className="typo-title-02 text-foreground">
          차단한 사용자의 게시물이에요
        </p>
        <Button size="l" variant="primary" onClick={() => router.replace('/')}>
          홈으로
        </Button>
        {blockUi}
      </div>
    )

  // 본인 게시글은 서버에서 신고를 거부하므로 메뉴에서도 제외
  const isOwnVote = !!profile && profile.nickname === data.creatorNickname
  const categoryMeta = getCategoryMeta(data.category)
  const authorId = data.authorId
  const moreMenu = isOwnVote ? undefined : (
    <MoreMenu
      label="게시글 메뉴"
      items={[
        {
          label: '신고',
          icon: 'tabler:flag',
          onSelect: () => openReport('VOTE', data.voteId),
        },
        // 작성자 ID 를 받은 경우에만 차단 가능 (서버 미배포 · 탈퇴 회원 제외)
        ...(authorId
          ? [
              {
                label: '이 사용자 차단',
                icon: 'tabler:ban',
                onSelect: () => openBlock(authorId, data.creatorNickname),
              },
            ]
          : []),
      ]}
    />
  )

  // 공유는 쿼리 없는 canonical 주소로 (공유 미리보기 · 검색 중복 URL 방지)
  const versus = data.options.map((o) => o.content).join(' vs ')
  const shareData = {
    url: `${SITE_URL}/poll/${data.voteId}`,
    title: data.title,
    text: `${data.title} — ${versus}, 너라면 뭐 골라?`,
  }
  // 투표한 상태면 내 선택을 담아 공유 (받은 사람이 투표 후 비교)
  const myPickOption = data.hasVoted
    ? data.options.find((o) => o.label === data.votedOptionLabel)
    : undefined
  const myPickContent = myPickOption?.content.trim()
  const pickShareData =
    myPickOption && myPickContent && data.votedOptionLabel
      ? {
          ...shareData,
          url: withFromParam(shareData.url, data.votedOptionLabel),
          text: mySharePickText(
            myPickContent,
            myPickOption.voteCount,
            data.totalVoteCount,
          ),
        }
      : null
  // URL 에 from 이 실제로 실린 경우에만 true (A~D 외 라벨이면 from 이 빠짐)
  const hasPick = pickShareData !== null && pickShareData.url !== shareData.url
  const activeShareData = pickShareData ?? shareData
  const headerActions = (
    <div className="flex items-center gap-ds-3">
      <ShareButton
        {...activeShareData}
        analytics={{ voteId: data.voteId, location: 'header', hasPick }}
      />
      {moreMenu}
    </div>
  )

  return (
    <div
      className={cn('flex min-h-screen flex-col bg-card', DESKTOP_PAGE_WIDE)}
    >
      <Header
        className="lg:hidden"
        // 투표 제목(PollCard)이 h1
        titleAs="p"
        title="밸런스 게임"
        showBackButton
        onBackClick={handleBackClick}
        trailing={headerActions}
      />
      {/* PC: 뒤로가기 대신 브레드크럼 (JSON-LD BreadcrumbList 와 같은 경로) */}
      <div className="mb-ds-4 hidden items-center justify-between lg:flex">
        <nav
          aria-label="현재 위치"
          className="typo-label-02 text-brand-gray-100"
        >
          <ol className="flex items-center gap-ds-2">
            <li>
              <Link href="/" className="hover:text-primary">
                홈
              </Link>
            </li>
            <li aria-hidden>/</li>
            <li>
              <Link
                href={
                  categoryMeta
                    ? `/balanse?category=${categoryMeta.param}`
                    : '/balanse'
                }
                className="hover:text-primary"
              >
                {categoryMeta
                  ? `${categoryMeta.label} 밸런스게임`
                  : '밸런스게임'}
              </Link>
            </li>
          </ol>
        </nav>
        {headerActions}
      </div>
      <div className="lg:flex lg:items-start lg:gap-ds-8">
        <div className="flex min-w-0 flex-col lg:flex-1 lg:gap-ds-4">
          <div className="mx-auto w-full min-w-0 max-w-xl p-4 pb-24 lg:max-w-none lg:p-0">
            {data && !data.hasVoted && (
              <FriendCompare
                from={from}
                myLabel={null}
                hasVoted={false}
                options={statOptions}
              />
            )}
            {data && (
              <PollCard
                // 재조회 후 hasVoted·득표 수로 내부 state 를 다시 초기화
                key={synced ? 'synced' : 'ssr'}
                ready={synced}
                pendingVoteReady={detailSynced}
                // 투표 후 결과 차트(VoteChart) 노출을 위해 부모 데이터도 갱신
                onVoteChange={handleVoteChange}
                voteId={data.voteId}
                category={data.category}
                createdBy={data.creatorNickname}
                creatorTitle={data.creatorTitle}
                title={data.title}
                content={data.content}
                options={data.options.map((opt) => ({
                  optionId: opt.optionId,
                  content: opt.content,
                  imageUrl: opt.imageUrl,
                  vote_count: opt.voteCount,
                }))}
                totalParticipants={data.totalVoteCount}
                hasVoted={data.hasVoted}
                votedOptionLabel={data.votedOptionLabel ?? undefined}
                postLoginReturnPath={postLoginReturnPath}
              />
            )}
            {data && data.hasVoted && (
              <VoteChart
                voteId={data.voteId}
                options={statOptions}
                showStats={showStats}
                setShowStatsAction={setShowStats}
                locked={statsLocked}
                loginHref={postLoginReturnPath}
              />
            )}
            {data && data.hasVoted && (
              <FriendCompare
                from={from}
                myLabel={data.votedOptionLabel}
                hasVoted
                options={statOptions}
              />
            )}
            {/* 투표 직후가 공유 의향이 가장 높은 순간 → 결과 아래 공유 유도 */}
            {myPickOption && myPickContent && data.votedOptionLabel && (
              <p className="typo-label-01 mt-4 text-center text-brand-gray-200">
                {myPickLine(
                  data.votedOptionLabel,
                  myPickContent,
                  myPickOption.voteCount,
                  data.totalVoteCount,
                )}
              </p>
            )}
            {data && data.hasVoted && (
              <Button
                variant="secondary"
                fullWidth
                className="my-4"
                leadingIcon={
                  <Icon icon="tabler:share" width={20} aria-hidden />
                }
                onClick={() =>
                  shareLink({
                    ...activeShareData,
                    analytics: {
                      voteId: data.voteId,
                      location: 'post_vote',
                      hasPick,
                    },
                  })
                }
              >
                친구는 뭘 골랐을까? 물어보기
              </Button>
            )}
            {/* 투표 직후 '나도 만들어볼까' 유도 → 글쓰기 진입 */}
            {data && data.hasVoted && (
              <Link
                href="/create?from=poll"
                onClick={() =>
                  trackEvent('create_cta_click', { vote_id: data.voteId })
                }
                className="mb-4 flex items-center gap-3 rounded-2xl border border-brand-gray-75 bg-card px-5 py-4"
              >
                <Icon icon="tabler:pencil-plus" width={24} aria-hidden />
                <span className="flex flex-1 flex-col">
                  <span className="typo-body-c-02 text-brand-gray-200">
                    나도 이런 고민 있다면?
                  </span>
                  <span className="typo-label-02 text-foreground">
                    밸런스 게임 만들기
                  </span>
                </span>
                <Icon icon="tabler:chevron-right" width={20} aria-hidden />
              </Link>
            )}
            {/*
              로그인 사용자의 hasVoted 동기화 전: 결과 토글 + 공유 버튼 자리를 같은 크기로 미리 잡아
              동기화 후 '이미 투표함'이면 아래 댓글이 밀리지 않게. 미투표로 밝혀지면 자리만 빠진다.
              노출은 globals.css 의 html[data-has-token] 규칙 (토큰 없는 방문자·크롤러에겐 미노출)
            */}
            {!synced && !data.hasVoted && (
              <div data-poll-result-placeholder aria-hidden>
                {/* VoteChart 바깥 래퍼·토글과 같은 구조 */}
                <div className="mt-4 flex flex-col gap-3">
                  <div className="typo-label-01 flex w-full animate-pulse items-center justify-between rounded-2xl border border-transparent bg-brand-gray-50 px-5 py-4">
                    <span className="invisible">투표 결과 자세히 보기</span>
                    <Icon
                      icon="icon-park-outline:down"
                      width={20}
                      className="invisible"
                    />
                  </div>
                </div>
                <div
                  className={cn(
                    buttonVariants({ variant: 'gray', fullWidth: true }),
                    'my-4 animate-pulse',
                  )}
                >
                  <span className="invisible">
                    친구는 뭘 골랐을까? 물어보기
                  </span>
                </div>
                <div className="mb-4 flex animate-pulse items-center gap-3 rounded-2xl border border-transparent bg-brand-gray-50 px-5 py-4">
                  <span className="flex flex-1 flex-col">
                    <span className="typo-body-c-02 invisible">
                      나도 이런 고민 있다면?
                    </span>
                    <span className="typo-label-02 invisible">
                      밸런스 게임 만들기
                    </span>
                  </span>
                </div>
              </div>
            )}
            {bestComment && bestComment.totalCommentCount > 1 && (
              <PreviewCommentCard
                content={bestComment.content}
                commentsNumber={bestComment.totalCommentCount}
              />
            )}
            <CommentDetail
              comments={comments}
              voteId={data.voteId}
              profile={profile}
              postLoginReturnPath={postLoginReturnPath}
            />
            {related}
          </div>
          {/* 모바일: 하단 고정 입력창 · PC: 댓글 아래 카드 */}
          <div
            className="fixed inset-x-0 bottom-0 z-30 bg-card lg:static lg:z-auto lg:overflow-hidden lg:rounded-2xl lg:shadow-[0_0_4px_rgba(0,0,0,0.06)]"
            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
          >
            <div className="mx-auto max-w-xl lg:max-w-none">
              <CommentInput
                voteId={data.voteId}
                onCommentCreated={refetchComments}
                postLoginReturnPath={postLoginReturnPath}
              />
            </div>
          </div>
        </div>
        {sidebar}
      </div>
      {reportUi}
      {blockUi}
    </div>
  )
}
