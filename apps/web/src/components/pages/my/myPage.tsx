'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Icon } from '@/components/ui/icon'
import { useIsPushApp } from '@/components/_shared/notificationEntryLink'
import {
  mySkeletonFor,
  TextSkeleton,
} from '@/components/_shared/skeleton/mySkeletons'
import Header from '@/components/_shared/header'
import Avatar from '@/components/_shared/avatar'
import { iconButtonVariants } from '@/components/ui/iconButton'
import { useAppSelector } from '@/hooks/utils/useAppSelector'
import { useAppDispatch } from '@/hooks/utils/useAppDispatch'
import {
  fetchMypageDataThunk,
  fetchPointHistoryThunk,
  fetchTitlesThunk,
} from '@/store/thunks/memberThunks'
import { logoutThunk } from '@/store/thunks/authThunks'
import {
  fetchMemberSummary,
  type MemberActivitySummary,
} from '@/api/member/member'
import { entryHrefWithRedirect } from '@/utils/authRedirect'
import { cn } from '@/lib/utils'
import { isAppWebView } from '@/lib/analytics'
import { openStoreReview } from '@/utils/storeReview'
import { DESKTOP_PAGE_COLUMN } from '@/constants/layout'

const GENDER_LABEL: Record<string, string> = { MALE: '남성', FEMALE: '여성' }

const AGE_LABEL: Record<string, string> = {
  TEN: '10대',
  TWENTY: '20대',
  THIRTY: '30대',
  OVER_FORTY: '40대',
}

/** 성별·나이·MBTI 는 선택 입력이라 입력한 것만 이어 붙인다 */
const profileSummary = (p: {
  gender: string | null
  age: string | null
  mbti: string | null
}) =>
  [
    p.gender ? GENDER_LABEL[p.gender] : null,
    p.age ? AGE_LABEL[p.age] : null,
    p.mbti,
  ]
    .filter(Boolean)
    .join(' · ')

function MyPage() {
  const router = useRouter()
  // 서버 렌더와 첫 렌더를 맞추려고 마운트 후에 앱 여부를 확인한다
  const [inApp, setInApp] = useState(false)
  useEffect(() => setInApp(isAppWebView()), [])
  const inPushApp = useIsPushApp()
  const pathname = usePathname()
  const dispatch = useAppDispatch()
  const mypageData = useAppSelector((s) => s.member.mypageData)
  const pointHistory = useAppSelector((s) => s.member.pointHistory)
  const titles = useAppSelector((s) => s.member.titles)
  // 조회 실패 시에만 '-P' · '미장착' 대체 문구. 그 전에는 같은 크기의 스켈레톤
  const [pointFailed, setPointFailed] = useState(false)
  const [titlesFailed, setTitlesFailed] = useState(false)
  // 활동 개수. undefined = 불러오는 중, null = 실패
  const [summary, setSummary] = useState<MemberActivitySummary | null>()

  useEffect(() => {
    if (!mypageData) {
      void (async () => {
        try {
          await dispatch(fetchMypageDataThunk())
        } catch {
          router.replace(entryHrefWithRedirect(pathname))
        }
      })()
    }
  }, [dispatch, mypageData, pathname, router])

  useEffect(() => {
    if (!pointHistory)
      void dispatch(fetchPointHistoryThunk()).catch(() => setPointFailed(true))
  }, [dispatch, pointHistory])

  useEffect(() => {
    if (!titles)
      void dispatch(fetchTitlesThunk()).catch(() => setTitlesFailed(true))
  }, [dispatch, titles])

  useEffect(() => {
    fetchMemberSummary()
      .then(setSummary)
      .catch(() => setSummary(null))
  }, [])

  // loading.tsx 와 같은 마이 스켈레톤을 이어 보여준다 (모바일 · PC 공통)
  if (!mypageData) return mySkeletonFor('/my')

  const point = pointHistory?.[0]?.remainingPoint ?? null
  const equippedTitle =
    titles &&
    [...titles.defaultTitles, ...titles.ownedTitles].find((t) => t.equipped)

  // typo-title-01 한 줄(28px) 자리. 값이 오기 전 잘못된 대체 문구가 먼저 보이지 않게
  const valueSkeleton = <TextSkeleton className="h-7 w-16" />
  const pointValue =
    point !== null
      ? `${point.toLocaleString()}P`
      : pointHistory || pointFailed
        ? '-P'
        : valueSkeleton
  const titleValue = equippedTitle
    ? equippedTitle.title
    : titles || titlesFailed
      ? '미장착'
      : valueSkeleton

  const handleLogout = async () => {
    await dispatch(logoutThunk())
    router.push('/entry')
  }

  return (
    <div
      className={cn(
        'flex min-h-screen flex-col bg-card pb-24',
        DESKTOP_PAGE_COLUMN,
      )}
    >
      <Header title="마이" />

      {/* 프로필 */}
      <section className="flex items-center gap-4 bg-card px-5 py-6">
        <Avatar src={mypageData.profile_image_url} size="lg" />
        <div className="flex flex-1 flex-col gap-1">
          <p className="typo-heading-05 text-foreground">
            {mypageData.nickname}
          </p>
          {profileSummary(mypageData) && (
            <p className="typo-body-c-01 text-brand-gray-100">
              {profileSummary(mypageData)}
            </p>
          )}
        </div>
        <Link
          href="/my/edit"
          aria-label="프로필 설정"
          className={iconButtonVariants()}
        >
          <Icon icon="weui:setting-filled" width={24} aria-hidden />
        </Link>
      </section>

      {/* 활동 요약 (Figma 3열 stats 카드) */}
      <section className="px-5 pb-4">
        <div className="grid grid-cols-3 divide-x divide-brand-gray-75 rounded-2xl border border-brand-gray-75 bg-card py-4">
          <StatCell
            label="내 게임"
            href="/my/created"
            count={
              summary === undefined ? undefined : summary?.createdVoteCount
            }
          />
          <StatCell
            label="투표한 게임"
            href="/my/voted"
            count={summary === undefined ? undefined : summary?.votedVoteCount}
          />
          <StatCell
            label="작성한 댓글"
            href="/my/comment"
            count={summary === undefined ? undefined : summary?.commentCount}
          />
        </div>
      </section>

      {/* 포인트 & 칭호 요약 */}
      <section className="grid grid-cols-2 gap-3 px-5 pb-4">
        <Link
          href="/my/point"
          className="flex flex-col items-start gap-1 rounded-2xl bg-card p-4 text-left shadow-[0_0_4px_rgba(0,0,0,0.06)]"
        >
          <span className="typo-body-c-01 text-brand-gray-100">내 포인트</span>
          <span className="typo-title-01 text-primary">{pointValue}</span>
        </Link>
        <Link
          href="/my/titles"
          className="flex flex-col items-start gap-1 rounded-2xl bg-card p-4 text-left shadow-[0_0_4px_rgba(0,0,0,0.06)]"
        >
          <span className="typo-body-c-01 text-brand-gray-100">내 칭호</span>
          <span className="typo-title-01 text-foreground">{titleValue}</span>
        </Link>
      </section>

      {/* 내 활동 */}
      <section className="flex flex-col gap-1 bg-card px-5 py-4">
        <h2 className="typo-title-03 pb-2 text-brand-gray-200">내 활동</h2>
        {[
          { href: '/my/created', label: '내가 만든 밸런스 게임' },
          { href: '/my/voted', label: '내가 투표한 밸런스 게임' },
          { href: '/my/comment', label: '내가 작성한 댓글' },
          { href: '/attendance', label: '출석 체크' },
          { href: '/ranking', label: '주간 랭킹' },
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="typo-label-02 flex items-center justify-between py-3 text-foreground"
          >
            {item.label}
            <Icon
              icon="icon-park-outline:right"
              className="text-brand-gray-100"
              width={20}
              aria-hidden
            />
          </Link>
        ))}
      </section>

      <div className="h-2 bg-brand-gray-50" />

      {/* 앱 안에서만: 스토어 리뷰 화면으로 이동 */}
      {inApp && (
        <>
          <section className="flex flex-col gap-1 bg-card px-5 py-4">
            <button
              type="button"
              onClick={openStoreReview}
              className="typo-label-02 flex items-center justify-between py-3 text-foreground"
            >
              앱 평가하기
              <Icon
                icon="icon-park-outline:right"
                className="text-brand-gray-100"
                width={20}
                aria-hidden
              />
            </button>
          </section>
          <div className="h-2 bg-brand-gray-50" />
        </>
      )}

      {/* 계정 관리 */}
      <section className="flex flex-col gap-1 bg-card px-5 py-4">
        <h2 className="typo-title-03 pb-2 text-brand-gray-200">계정 관리</h2>
        {inPushApp && (
          <Link
            href="/settings/notifications"
            className="typo-label-02 py-3 text-left text-foreground"
          >
            알림 설정
          </Link>
        )}
        <Link
          href="/my/blocks"
          className="typo-label-02 py-3 text-left text-foreground"
        >
          차단한 사용자
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="typo-label-02 py-3 text-left text-foreground"
        >
          로그아웃
        </button>
        <Link
          href="/account-deletion"
          className="typo-label-02 py-3 text-left text-brand-gray-100"
        >
          탈퇴하기
        </Link>
      </section>
    </div>
  )
}

function StatCell({
  label,
  href,
  count,
}: {
  label: string
  href: string
  /** undefined = 불러오는 중(스켈레톤), null = 실패('-') */
  count: number | null | undefined
}) {
  return (
    <Link
      href={href}
      className="flex flex-col items-center justify-center gap-1"
    >
      <span className="typo-body-c-01 text-brand-gray-100">{label}</span>
      {count === undefined ? (
        <TextSkeleton className="h-6 w-8" />
      ) : (
        <span className="typo-title-02 text-foreground">
          {count === null ? '-' : count.toLocaleString()}
        </span>
      )}
    </Link>
  )
}

export default MyPage
