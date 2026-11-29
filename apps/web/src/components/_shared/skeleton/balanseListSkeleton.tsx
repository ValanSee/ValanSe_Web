'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { getCategoryIntro } from '@/constants/categoryIntro'
import { HotTrendingBarPlaceholder } from '@/components/pages/balanse/hotTrendingBar'

const BLOCK = 'animate-pulse rounded-xl bg-brand-gray-50'

/**
 * 밸런스 게임 목록 로딩 자리 (카드 3개). 첫 목록을 받는 중 · loading.tsx 에서 사용.
 * 실제 목록(balansePage) · 카드(BalanseVoteCard)와 같은 여백 · 높이로 맞춰 교체될 때 밀리지 않게 한다.
 */
export function BalanseListSkeleton() {
  return (
    <div
      className="flex flex-col gap-3 px-4 pt-4 lg:grid lg:grid-cols-2 lg:gap-ds-4 lg:px-0 lg:pt-0"
      aria-hidden
    >
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="flex flex-col gap-3 rounded-2xl bg-card p-5 shadow-[0_0_4px_rgba(0,0,0,0.08)]"
        >
          {/* 카테고리 칩 · 작성자 줄 (28px) */}
          <div className="flex h-7 items-center gap-2">
            <div className="h-7 w-14 animate-pulse rounded-full bg-brand-gray-50" />
            <div className={`${BLOCK} h-4 w-24`} />
          </div>
          {/* 제목 (typo-heading-06 한 줄) */}
          <div className={`${BLOCK} h-[22px] w-3/4`} />
          {/* 내용 (두 줄) */}
          <div className={`${BLOCK} h-[45px]`} />
          {/* 선택지 2개 (세로) */}
          <div className={`${BLOCK} h-[46px]`} />
          <div className={`${BLOCK} h-[46px]`} />
          {/* 참여 수 · 댓글 수 */}
          <div className="flex h-5 items-center justify-between">
            <div className={`${BLOCK} h-4 w-20`} />
            <div className={`${BLOCK} h-4 w-8`} />
          </div>
        </div>
      ))}
    </div>
  )
}

function CategoryIntro() {
  const category = useSearchParams().get('category') || 'ALL'
  return <>{getCategoryIntro(category)}</>
}

/**
 * 목록 위 카테고리 소개 문구 + HOT 바 자리 (loading.tsx 전용, 모바일).
 * 소개 문구는 실제 문장을 그대로 넣어 줄 수(높이)를 실제 화면과 맞춘다.
 */
export function BalanseListHeadSkeleton() {
  return (
    <>
      <p className="typo-body-c-01 px-4 py-3 text-brand-gray-100">
        <Suspense fallback={getCategoryIntro('ALL')}>
          <CategoryIntro />
        </Suspense>
      </p>
      <HotTrendingBarPlaceholder />
    </>
  )
}
