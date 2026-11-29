'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import Header from '@/components/_shared/header'
import {
  myPageRootClass,
  PointBodySkeleton,
} from '@/components/_shared/skeleton/mySkeletons'
import { useAppSelector } from '@/hooks/utils/useAppSelector'
import { useAppDispatch } from '@/hooks/utils/useAppDispatch'
import { fetchPointHistoryThunk } from '@/store/thunks/memberThunks'
import { entryHrefWithRedirect } from '@/utils/authRedirect'
import PointHeaderSection from './pointHeaderSection'
import PointPolicyNotice from './pointPolicyNotice'
import PointHistoryList from './pointHistoryList'

const PointPage = () => {
  const router = useRouter()
  const pathname = usePathname()
  const dispatch = useAppDispatch()
  const pointHistory = useAppSelector((state) => state.member.pointHistory)

  useEffect(() => {
    void (async () => {
      try {
        await dispatch(fetchPointHistoryThunk())
      } catch {
        router.replace(entryHrefWithRedirect(pathname))
      }
    })()
  }, [dispatch, pathname, router])

  const header = (
    <Header
      title="내 포인트"
      showBackButton
      onBackClick={() => router.push('/my')}
    />
  )

  // loading.tsx 와 같은 헤더 + 본문 스켈레톤을 이어 보여준다 (로고 로더 없이)
  if (!pointHistory) {
    return (
      <div className={myPageRootClass()}>
        {header}
        <PointBodySkeleton />
      </div>
    )
  }

  const currentPoint = pointHistory[0]?.remainingPoint ?? 0

  return (
    <div className={myPageRootClass()}>
      {header}
      <PointHeaderSection point={currentPoint} />
      <PointPolicyNotice />
      <div className="h-2 bg-brand-gray-50" />
      <PointHistoryList items={pointHistory} />
    </div>
  )
}

export default PointPage
