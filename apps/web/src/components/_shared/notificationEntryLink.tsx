'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Icon } from '@/components/ui/icon'
import { isPushSupported } from '@/lib/push/bridge'
import { cn } from '@/lib/utils'

/** 앱(푸시 브리지)에서만 마운트 후 true — 서버 렌더와 첫 렌더는 항상 false */
export function useIsPushApp(): boolean {
  const [app, setApp] = useState(false)
  useEffect(() => setApp(isPushSupported()), [])
  return app
}

/** 홈 헤더 알림 설정(/settings/notifications) 진입 벨 아이콘 — 앱에서만 */
export default function NotificationEntryLink({
  className,
}: {
  className?: string
}) {
  if (!useIsPushApp()) return null
  return (
    <Link
      href="/settings/notifications"
      aria-label="알림 설정"
      className={cn(
        'inline-flex h-10 w-10 items-center justify-center rounded-lg text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
        className,
      )}
    >
      <Icon icon="tabler:bell" width={24} aria-hidden />
    </Link>
  )
}
