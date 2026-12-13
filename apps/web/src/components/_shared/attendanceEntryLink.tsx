'use client'

import Link from 'next/link'
import CalendarIcon from '@/components/_shared/icons/calendarIcon'
import { cn } from '@/lib/utils'

interface AttendanceEntryLinkProps {
  /** 오늘 출석 여부. false 일 때만 점을 그린다 (true·null 은 점 없음) */
  attended: boolean | null
  className?: string
}

/** 출석 체크(/attendance) 진입 아이콘 — 미출석이면 우상단에 점 */
export default function AttendanceEntryLink({
  attended,
  className,
}: AttendanceEntryLinkProps) {
  const showDot = attended === false
  return (
    <Link
      href="/attendance"
      aria-label={showDot ? '출석 체크 — 오늘 미출석' : '출석 체크'}
      className={cn(
        'relative inline-flex h-10 w-10 items-center justify-center rounded-lg text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
        className,
      )}
    >
      <CalendarIcon size={24} />
      {showDot && (
        <span
          aria-hidden
          className="absolute right-2 top-2 h-2 w-2 rounded-full bg-primary ring-2 ring-card"
        />
      )}
    </Link>
  )
}
