'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { isAxiosError } from 'axios'
import FlameIcon from '@/components/_shared/icons/flameIcon'
import PointCoinIcon from '@/components/_shared/icons/pointCoinIcon'
import StampIcon from '@/components/_shared/icons/stampIcon'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { toast } from '@/components/ui/toaster'
import { fetchAttendanceMe, postAttendance } from '@/api/attendance'
import { kstTodayString } from '@/components/pages/today/todayDate'
import {
  baseAttendancePoint,
  bonusLine,
  markAttendedToday,
  nextBonusDate,
  rewardLine,
} from '@/components/pages/attendance/attendanceCopy'
import { cn } from '@/lib/utils'
import type { AttendanceStatus } from '@/types/attendance'

/** 그날 시트를 닫았다는 표시 — 값은 KST 날짜 */
const DISMISS_KEY = 'attendanceSheetDismissed'
/** 홈 진입 후 시트가 올라오기까지 지연(ms) */
const OPEN_DELAY_MS = 800
/** 출석 완료 후 자동으로 닫히기까지(ms) */
const CLOSE_AFTER_DONE_MS = 1500

function isDismissedToday(today: string): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === today
  } catch {
    return false
  }
}

function saveDismissed(today: string): void {
  try {
    localStorage.setItem(DISMISS_KEY, today)
  } catch {
    // 저장 못 하면 다음 방문에 다시 뜰 수 있을 뿐
  }
}

interface ViewProps {
  open: boolean
  status: AttendanceStatus
  /** 출석 기준 오늘(KST) */
  today: string
  attending: boolean
  onAttend: () => void
  /** X·바깥 탭·"오늘은 그만 보기" 공통 */
  onDismiss: () => void
}

/** 시트 화면(상태 없음) — 스토리에서 직접 그린다 */
export function AttendanceSheetView({
  open,
  status,
  today,
  attending,
  onAttend,
  onDismiss,
}: ViewProps) {
  const { attendedToday, currentStreak, nextBonus, reward } = status
  const baseLine = reward ? rewardLine(baseAttendancePoint(reward)) : null
  const bonusLines = (reward?.bonuses ?? [])
    .map((b) => bonusLine(b, currentStreak))
    .filter((line): line is string => line !== null)
  // 오늘 출석이 보너스 날이면 미리 알려 준다
  const bonusToday =
    !attendedToday && nextBonus && nextBonusDate(status, today) === today
      ? `오늘 출석하면 ${nextBonus.day}일 보너스 +${nextBonus.point}P!`
      : null

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onDismiss()}>
      <SheetContent
        side="bottom"
        className="mx-auto max-w-xl rounded-t-[20px] bg-card px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-6 motion-reduce:animate-none motion-reduce:duration-0 lg:bottom-1/2 lg:translate-y-1/2 lg:rounded-[20px] lg:border"
      >
        <SheetHeader className="text-left">
          <SheetTitle className="inline-flex items-center gap-1.5">
            <FlameIcon size={18} />
            {currentStreak > 0
              ? `지금 연속 출석 ${currentStreak}일째`
              : '오늘부터 연속 출석을 시작해요'}
          </SheetTitle>
          <SheetDescription>
            {attendedToday
              ? '오늘 출석을 마쳤어요'
              : (bonusToday ?? '매일 출석하고 포인트를 받아 가세요')}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-4 flex flex-col gap-2">
          {attendedToday ? (
            <div
              role="status"
              className="flex flex-col items-center gap-2 rounded-2xl bg-hero-trending p-4 text-primary-foreground"
            >
              <p className="typo-title-03 inline-flex items-center gap-1.5">
                <StampIcon size={18} />
                오늘 출석 완료
              </p>
              {(baseLine || bonusLines.length > 0) && (
                <div className="flex flex-wrap justify-center gap-1.5 duration-500 animate-in fade-in slide-in-from-bottom-1 motion-reduce:animate-none">
                  {baseLine && (
                    <span className="typo-label-01 inline-flex items-center gap-1 rounded-full bg-card py-1 pl-2 pr-3 text-primary">
                      <PointCoinIcon size={14} />
                      {baseLine}
                    </span>
                  )}
                  {bonusLines.map((line) => (
                    <span
                      key={line}
                      className="typo-label-01 rounded-full bg-brand-yellow-300 px-3 py-1 text-brand-black"
                    >
                      {line}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={onAttend}
                disabled={attending}
                aria-busy={attending}
                className={cn(
                  'typo-title-03 flex w-full items-center justify-center gap-1.5 rounded-xl bg-primary py-3.5 text-primary-foreground transition-opacity',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
                  attending ? 'opacity-70' : 'active:opacity-80',
                )}
              >
                출석하기
                <span className="typo-label-01 opacity-80">+1P</span>
              </button>
              <button
                type="button"
                onClick={onDismiss}
                className="typo-body-c-02 py-2 text-brand-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                오늘은 그만 보기
              </button>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

interface Props {
  isLoggedIn: boolean
  /** useAttendedToday 결과 — null 은 모름(비로그인·조회 전·실패) */
  attendedToday: boolean | null
  /** 홈이 제출 중인 오늘 투표가 없다고 확인한 뒤에만 true (투표 결과를 시트가 덮지 않게) */
  ready: boolean
  /**
   * 시트가 더 열릴 일이 없어졌을 때(안 열기로 함·열었다가 닫음) 한 번 알린다.
   * 홈이 시트 뒤에 다른 팝업을 띄울 때 겹치지 않게 순서를 맞추는 용도
   */
  onSettled?: () => void
}

/**
 * 홈 진입 시 올라오는 출석 시트.
 * 로그인 + 오늘 미출석(false 확정) + 오늘 "그만 보기" 안 함이면 마운트 후 0.8초 뒤 현황을 받아 연다.
 * 시트 안에서 바로 출석하고, 완료하면 1.5초 뒤 닫힌다. 첫 렌더·SSR 에서는 열지 않는다.
 */
export default function AttendanceSheet({
  isLoggedIn,
  attendedToday,
  ready,
  onSettled,
}: Props) {
  const onSettledRef = useRef(onSettled)
  useEffect(() => {
    onSettledRef.current = onSettled
  }, [onSettled])
  const settle = useCallback(() => onSettledRef.current?.(), [])
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState<AttendanceStatus | null>(null)
  const [attending, setAttending] = useState(false)
  const attendingRef = useRef(false)
  const todayRef = useRef(kstTodayString())
  // 한 번 열었거나 시도했으면 같은 마운트에서 다시 열지 않는다
  const triggeredRef = useRef(false)

  const shouldOpen = ready && isLoggedIn && attendedToday === false

  useEffect(() => {
    if (!shouldOpen || triggeredRef.current) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      const today = kstTodayString()
      if (isDismissedToday(today)) {
        settle()
        return
      }
      todayRef.current = today
      fetchAttendanceMe(today, today)
        .then((next) => {
          if (cancelled) return
          triggeredRef.current = true
          if (next.attendedToday) {
            // 다른 기기·탭에서 이미 출석 — 헤더 점만 끈다
            markAttendedToday(today)
            settle()
            return
          }
          setStatus(next)
          setOpen(true)
        })
        .catch(() => {
          // 현황을 못 받으면 열지 않는다 (홈 사용을 방해하지 않음)
          if (!cancelled) settle()
        })
    }, OPEN_DELAY_MS)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [shouldOpen, settle])

  const done = status?.attendedToday === true

  // 출석 완료 후 자동 닫힘 (헤더 점이 꺼져 shouldOpen 이 바뀌어도 이 타이머는 유지)
  useEffect(() => {
    if (!done) return
    const timer = window.setTimeout(() => {
      setOpen(false)
      settle()
    }, CLOSE_AFTER_DONE_MS)
    return () => window.clearTimeout(timer)
  }, [done, settle])

  const handleDismiss = useCallback(() => {
    saveDismissed(todayRef.current)
    setOpen(false)
    settle()
  }, [settle])

  const handleAttend = async () => {
    if (attendingRef.current || !status || status.attendedToday) return
    attendingRef.current = true
    setAttending(true)
    const today = todayRef.current
    try {
      const next = await postAttendance()
      markAttendedToday(today)
      setStatus(next)
    } catch (e) {
      if (isAxiosError(e) && e.response?.status === 409) {
        // 동시 중복 요청 — 현황을 다시 받아 출석 완료로 보여 준다
        try {
          const latest = await fetchAttendanceMe(today, today)
          if (latest.attendedToday) {
            markAttendedToday(today)
            setStatus(latest)
          } else {
            toast.error('출석하지 못했어요. 잠시 후 다시 시도해 주세요')
          }
        } catch {
          toast.error('출석하지 못했어요. 잠시 후 다시 시도해 주세요')
        }
      } else {
        console.error('출석 실패', e)
        toast.error('출석하지 못했어요. 잠시 후 다시 시도해 주세요')
      }
    } finally {
      attendingRef.current = false
      setAttending(false)
    }
  }

  if (!status) return null

  return (
    <AttendanceSheetView
      open={open}
      status={status}
      today={todayRef.current}
      attending={attending}
      onAttend={handleAttend}
      onDismiss={handleDismiss}
    />
  )
}
