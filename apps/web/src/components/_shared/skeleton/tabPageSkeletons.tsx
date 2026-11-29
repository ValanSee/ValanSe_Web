import Header from '@/components/_shared/header'
import {
  BalanseListHeadSkeleton,
  BalanseListSkeleton,
} from '@/components/_shared/skeleton/balanseListSkeleton'
import Loading from '@/components/_shared/loading'

const BLOCK = 'animate-pulse rounded-xl bg-brand-gray-50'
const ROOT = 'flex min-h-screen flex-col bg-card pb-24'

export function BalansePageSkeleton() {
  return (
    <div className={ROOT} aria-busy aria-hidden>
      <Header className="lg:hidden" titleAs="p" title="밸런스 게임" />
      <div className="h-11 border-b border-brand-gray-75 lg:hidden" />
      <BalanseListHeadSkeleton />
      <BalanseListSkeleton />
    </div>
  )
}

export function CreatePageSkeleton() {
  return (
    <div className={ROOT} aria-busy aria-hidden>
      {/* aria-hidden 안이라 포커스 가능한 뒤로가기 버튼은 두지 않는다 (실제 페이지에만) */}
      <Header title="밸런스 게임 만들기" />
      <div className="flex flex-col gap-4 px-4 pt-4">
        <div className={`${BLOCK} h-14`} />
        <div className={`${BLOCK} h-32`} />
        <div className={`${BLOCK} h-14`} />
        <div className={`${BLOCK} h-14`} />
      </div>
    </div>
  )
}

function skeletonFor(pathname: string): React.ReactNode | null {
  switch (pathname) {
    case '/balanse':
      return <BalansePageSkeleton />
    case '/create':
      return <CreatePageSkeleton />
    default:
      return null
  }
}

/**
 * 탭 경로(정확 일치)일 때만 노드를 반환, 그 외는 null.
 * 스켈레톤은 모바일 전용(lg:hidden), PC 는 기존 로고 로더(hidden lg:block).
 */
export function tabPageSkeletonFor(pathname: string): React.ReactNode | null {
  const skeleton = skeletonFor(pathname)
  if (!skeleton) return null
  return (
    <>
      <div className="lg:hidden">{skeleton}</div>
      <div className="hidden lg:block">
        <Loading />
      </div>
    </>
  )
}
