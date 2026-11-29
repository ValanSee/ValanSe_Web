import Header from '@/components/_shared/header'
import { Icon } from '@/components/ui/icon'
import { cn } from '@/lib/utils'
import { DESKTOP_PAGE_COLUMN } from '@/constants/layout'

/**
 * 마이(/my, /my/*) 화면 스켈레톤.
 * loading.tsx · AuthGuard · 각 페이지의 데이터 대기 상태가 같은 모양을 그려서
 * 로고 로더 → 스켈레톤 → 본문 으로 두 번 바뀌던 것을 스켈레톤 → 본문 한 번으로 줄인다.
 * 모바일 · PC 공통 (PC 는 실제 페이지와 같은 DESKTOP_PAGE_COLUMN 컬럼).
 */

const BLOCK = 'animate-pulse rounded-xl bg-brand-gray-50'
const LINE = 'animate-pulse rounded-md bg-brand-gray-50'

/** 실제 페이지 루트와 같은 클래스 (pb-24 는 하단 탭바 여백이 있는 화면만) */
export const myPageRootClass = (withTabBarSpace = false) =>
  cn(
    'flex min-h-screen flex-col bg-card',
    withTabBarSpace && 'pb-24',
    DESKTOP_PAGE_COLUMN,
  )

/** 글자 한 줄 자리 (높이는 해당 typo 의 line-height 에 맞춰 넘긴다) */
export function TextSkeleton({ className }: { className?: string }) {
  return <span className={cn('block', LINE, className)} aria-hidden />
}

/** 탭바(TabBar) 와 같은 높이의 자리 */
function TabBarSkeleton({ count }: { count: number }) {
  return (
    <div className="flex h-11 items-end border-b border-brand-gray-75">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-1 justify-center pb-3">
          <TextSkeleton className="h-4 w-8" />
        </div>
      ))}
    </div>
  )
}

function SortRowSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('flex justify-end px-4', className)}>
      <div className="flex h-5 items-center">
        <TextSkeleton className="h-4 w-14" />
      </div>
    </div>
  )
}

/** 내가 만든 · 투표한 게임 목록 */
export function HistoryListSkeleton() {
  return (
    <div className="flex flex-col gap-3 px-4 pb-24 pt-3" aria-hidden>
      {[0, 1, 2].map((i) => (
        <div key={i} className={`${BLOCK} h-40`} />
      ))}
    </div>
  )
}

/** 내가 작성한 댓글 목록 */
export function CommentListSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      {[0, 1, 2].map((i) => (
        <div key={i} className={`${BLOCK} h-40 rounded-2xl`} />
      ))}
    </div>
  )
}

/** 포인트 화면 본문 (보유 포인트 · 정책 · 내역) */
export function PointBodySkeleton() {
  return (
    <div aria-hidden>
      <section className="flex flex-col gap-4 px-5 pb-6 pt-4">
        <div className="flex flex-col gap-1">
          <TextSkeleton className="h-5 w-24" />
          <TextSkeleton className="h-9 w-32" />
        </div>
        <div className={`${BLOCK} h-12`} />
      </section>
      <div className={`${BLOCK} mx-4 h-12`} />
      <div className="mt-2 h-2 bg-brand-gray-50" />
      <div className="flex flex-col px-4 pt-5">
        <TextSkeleton className="mb-3 h-6 w-24" />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center justify-between py-3">
            <div className="flex flex-col gap-1">
              <TextSkeleton className="h-5 w-28" />
              <TextSkeleton className="h-4 w-20" />
            </div>
            <TextSkeleton className="h-5 w-10" />
          </div>
        ))}
      </div>
    </div>
  )
}

/** 칭호 화면 본문 (장착 칭호 · 탭 · 목록) */
export function TitlesBodySkeleton() {
  return (
    <div aria-hidden>
      <section className="flex flex-col gap-2 px-5 pb-5 pt-4">
        <div className="flex items-center justify-between">
          <TextSkeleton className="h-5 w-24" />
          <TextSkeleton className="h-5 w-16" />
        </div>
        <TextSkeleton className="h-6 w-40" />
      </section>
      <div className="h-2 bg-brand-gray-50" />
      <TabBarSkeleton count={2} />
      <div className="flex flex-col px-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="flex items-start justify-between gap-3 border-b border-brand-gray-75 py-4"
          >
            <div className="flex flex-1 flex-col gap-2">
              <TextSkeleton className="h-5 w-32" />
              <TextSkeleton className="h-4 w-48" />
            </div>
            <div className={`${BLOCK} h-9 w-14 rounded-lg`} />
          </div>
        ))}
      </div>
    </div>
  )
}

/** 프로필 수정 화면 본문 */
export function EditBodySkeleton() {
  const field = (key: number, height: string) => (
    <div key={key} className="flex flex-col gap-3">
      <TextSkeleton className="h-6 w-14" />
      <div className={`${BLOCK} ${height}`} />
    </div>
  )

  return (
    <div className="flex flex-col gap-8 px-5 pb-8 pt-6" aria-hidden>
      <div className="flex flex-col items-center gap-3">
        <div className="size-[84px] animate-pulse rounded-full bg-brand-gray-50" />
        <TextSkeleton className="h-6 w-20" />
      </div>
      {field(0, 'h-12')}
      {field(1, 'h-12')}
      {field(2, 'h-[108px]')}
      {field(3, 'h-12')}
    </div>
  )
}

/** 차단한 사용자 목록 */
export function BlocksListSkeleton() {
  return (
    <div className="flex flex-col px-5" aria-hidden>
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="flex items-center justify-between border-b border-brand-gray-75 py-4"
        >
          <TextSkeleton className="h-4 w-24" />
          <div className={`${BLOCK} h-9 w-20 rounded-lg`} />
        </div>
      ))}
    </div>
  )
}

/** 마이 메인 본문 (프로필 · 활동 요약 · 포인트/칭호 · 메뉴) */
function MyHomeBodySkeleton() {
  return (
    <div aria-hidden>
      <section className="flex items-center gap-4 px-5 py-6">
        <div className="size-[72px] animate-pulse rounded-full bg-brand-gray-50" />
        <div className="flex flex-1 flex-col gap-1">
          <TextSkeleton className="h-6 w-28" />
          <TextSkeleton className="h-5 w-36" />
        </div>
      </section>
      <section className="px-5 pb-4">
        <div className={`${BLOCK} h-[83px] rounded-2xl`} />
      </section>
      <section className="grid grid-cols-2 gap-3 px-5 pb-4">
        <div className={`${BLOCK} h-[85px] rounded-2xl`} />
        <div className={`${BLOCK} h-[85px] rounded-2xl`} />
      </section>
      <section className="flex flex-col gap-1 px-5 py-4">
        <TextSkeleton className="mb-2 h-5 w-16" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="py-3">
            <TextSkeleton className="h-4 w-40" />
          </div>
        ))}
      </section>
    </div>
  )
}

/** 스켈레톤용 뒤로가기 자리. aria-hidden 안이라 버튼 대신 같은 크기의 아이콘만 둔다 */
const backPlaceholder = (
  <Icon
    icon="icon-park-outline:left"
    width={24}
    className="text-foreground"
    aria-hidden
  />
)

function SubPageSkeleton({
  title,
  withTabBarSpace,
  children,
}: {
  title: string
  withTabBarSpace?: boolean
  children: React.ReactNode
}) {
  return (
    <div className={myPageRootClass(withTabBarSpace)} aria-busy aria-hidden>
      <Header title={title} leading={backPlaceholder} />
      {children}
    </div>
  )
}

const historySkeleton = (title: string) => (
  <SubPageSkeleton title={title}>
    <TabBarSkeleton count={4} />
    <SortRowSkeleton className="pt-3" />
    <HistoryListSkeleton />
  </SubPageSkeleton>
)

/**
 * /my 와 /my/* 경로의 화면 스켈레톤 (헤더 포함). 그 외 경로는 null.
 */
export function mySkeletonFor(pathname: string): React.ReactNode | null {
  switch (pathname) {
    case '/my':
      return (
        <div className={myPageRootClass(true)} aria-busy aria-hidden>
          <Header title="마이" />
          <MyHomeBodySkeleton />
        </div>
      )
    case '/my/voted':
      return historySkeleton('내가 투표한 밸런스 게임')
    case '/my/created':
      return historySkeleton('내가 만든 밸런스 게임')
    case '/my/comment':
      return (
        <SubPageSkeleton title="내가 작성한 댓글" withTabBarSpace>
          <SortRowSkeleton className="pt-4" />
          <div className="px-4 pt-3">
            <CommentListSkeleton />
          </div>
        </SubPageSkeleton>
      )
    case '/my/point':
      return (
        <SubPageSkeleton title="내 포인트">
          <PointBodySkeleton />
        </SubPageSkeleton>
      )
    case '/my/titles':
      return (
        <SubPageSkeleton title="칭호">
          <TitlesBodySkeleton />
        </SubPageSkeleton>
      )
    case '/my/edit':
      return (
        <SubPageSkeleton title="프로필 수정">
          <EditBodySkeleton />
        </SubPageSkeleton>
      )
    case '/my/blocks':
      return (
        <SubPageSkeleton title="차단한 사용자">
          <p className="typo-body-c-02 px-5 pb-2 pt-4 text-brand-gray-200">
            차단한 사용자의 밸런스 게임과 댓글은 보이지 않아요
          </p>
          <BlocksListSkeleton />
        </SubPageSkeleton>
      )
    default:
      return null
  }
}
