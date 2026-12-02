'use client'

import { usePathname } from 'next/navigation'
import Loading from '@/components/_shared/loading'
import { mySkeletonFor } from '@/components/_shared/skeleton/mySkeletons'

/** /my · /my/* 이동 중: 로고 로더 대신 그 화면의 헤더 + 본문 스켈레톤 */
export default function MyLoading() {
  const pathname = usePathname()
  return <>{mySkeletonFor(pathname) ?? <Loading />}</>
}
