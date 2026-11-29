'use client'

import { usePathname } from 'next/navigation'
import Loading from '@/components/_shared/loading'
import { tabPageSkeletonFor } from '@/components/_shared/skeleton/tabPageSkeletons'

/**
 * 다른 라우트 그룹(홈 등)에서 /balanse 로 오면 balanse/loading.tsx 보다 이 경계가 먼저 보이므로
 * 탭 경로면 같은 스켈레톤을, 그 외는 기존 로고 로더를 보여 준다.
 */
export default function UnauthGroupLoading() {
  const pathname = usePathname()
  return <>{tabPageSkeletonFor(pathname) ?? <Loading />}</>
}
