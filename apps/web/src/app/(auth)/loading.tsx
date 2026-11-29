'use client'

import { usePathname } from 'next/navigation'
import Loading from '@/components/_shared/loading'
import { mySkeletonFor } from '@/components/_shared/skeleton/mySkeletons'

/** 다른 그룹에서 (auth) 로 들어올 때: 마이 경로는 로고 로더 대신 그 화면 스켈레톤 */
export default function AuthGroupLoading() {
  const pathname = usePathname()
  return <>{mySkeletonFor(pathname) ?? <Loading />}</>
}
