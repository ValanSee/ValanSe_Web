'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { isAxiosError } from 'axios'
import Header from '@/components/_shared/header'
import Loading from '@/components/_shared/loading'
import FlameIcon from '@/components/_shared/icons/flameIcon'
import { toast } from '@/components/ui/toaster'
import { fetchAttendanceMe, postAttendance } from '@/api/attendance'
import { fetchDailyToday } from '@/api/dailyVote'
import { cn } from '@/lib/utils'
import { DESKTOP_PAGE_COLUMN } from '@/constants/layout'
import type { AttendanceStatus } from '@/types/attendance'
import AttendanceHeroCard from './attendanceHeroCard'
import AttendanceCalendar from './attendanceCalendar'
import { kstTodayString } from '@/components/pages/today/todayDate'
import {
  attendanceToday,
  dailyStreakLabel,
  markAttendedToday,
  nextBonusDate,
} from './attendanceCopy'

interface ViewProps {
  status: AttendanceStatus
  attending: boolean
  onAttend: () => void
  /** 오늘의 밸런스 연속 참여 일수 (모르거나 0이면 숨김) */
  dailyStreak?: number | null
  /** 방금 찍은 도장 날짜 — 달력에서 한 번 찍히는 효과 */
  stampedDay?: string | null
  /** 기기 KST 날짜 대신 쓸 기준 시각 (스토리용) */
  now?: Date
}

/** 출석 페이지 본문 (데이터 없이 그리기만 — 스토리에서도 쓴다) */
export function AttendanceView({
  status,
  attending,
  onAttend,
  dailyStreak,
  stampedDay,
  now,
}: ViewProps) {
  const today = attendanceToday(status, now)
  const streakLabel = dailyStreakLabel(dailyStreak)

  const dailyLink = (
    <Link
      href="/"
      className="typo-title-04 mt-4 flex items-center justify-between rounded-xl bg-brand-violet-50 px-4 py-3 text-foreground"
    >
      <span>오늘의 밸런스도 하고 가기 ›</span>
      {streakLabel && (
        <span className="typo-label-01 inline-flex items-center gap-1 text-primary">
          <FlameIcon size={14} />
          {streakLabel}
        </span>
      )}
    </Link>
  )

  return (
    <div className="px-4 pb-8 pt-2">
      <AttendanceHeroCard
        status={status}
        onAttend={onAttend}
        attending={attending}
      />
      <div className="mt-4">
        <AttendanceCalendar
          days={status.days}
          today={today}
          nextBonusDay={nextBonusDate(status, today)}
          nextBonusPoint={status.nextBonus?.point}
          stampedDay={stampedDay}
        />
      </div>
      {dailyLink}
    </div>
  )
}

/**
 * 출석 체크 화면 (SCR-ATTENDANCE-001).
 * 들어오면 내 출석 현황과 오늘의 밸런스 연속 참여를 조회하고, 출석하기를 누르면 POST 응답으로 다시 그린다.
 */
export default function AttendancePage() {
  const [status, setStatus] = useState<AttendanceStatus | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [attending, setAttending] = useState(false)
  const [stampedDay, setStampedDay] = useState<string | null>(null)
  const [dailyStreak, setDailyStreak] = useState<number | null>(null)
  // 연타해도 요청은 한 번만 (state 반영 전 두 번째 클릭 차단)
  const attendingRef = useRef(false)
  // 조회한 기준 날짜(KST) — 자정을 넘겨 돌아오면 다시 조회
  const loadedDateRef = useRef(kstTodayString())

  const applyStatus = useCallback((next: AttendanceStatus) => {
    setStatus(next)
    if (next.attendedToday) markAttendedToday(attendanceToday(next))
  }, [])

  /** 현황 조회. 성공 여부를 돌려준다 */
  const load = useCallback(async (): Promise<boolean> => {
    setLoadFailed(false)
    loadedDateRef.current = kstTodayString()
    try {
      applyStatus(await fetchAttendanceMe())
      return true
    } catch (e) {
      console.error('출석 현황 조회 실패', e)
      setLoadFailed(true)
      return false
    }
  }, [applyStatus])

  const loadDailyStreak = useCallback(() => {
    // 연속 참여 줄은 부가 정보라 실패해도 숨기기만 한다
    fetchDailyToday()
      .then((today) => setDailyStreak(today?.myStreak?.current ?? null))
      .catch(() => setDailyStreak(null))
  }, [])

  useEffect(() => {
    void load()
    loadDailyStreak()
  }, [load, loadDailyStreak])

  // 켜 둔 채 KST 자정을 넘겼다가 돌아오면(앱 복귀·탭 전환) 어제 화면 대신 새로 조회
  useEffect(() => {
    const refreshIfDateChanged = () => {
      if (document.visibilityState === 'hidden') return
      if (kstTodayString() === loadedDateRef.current) return
      void load()
      loadDailyStreak()
    }
    document.addEventListener('visibilitychange', refreshIfDateChanged)
    window.addEventListener('focus', refreshIfDateChanged)
    return () => {
      document.removeEventListener('visibilitychange', refreshIfDateChanged)
      window.removeEventListener('focus', refreshIfDateChanged)
    }
  }, [load, loadDailyStreak])

  const handleAttend = async () => {
    if (attendingRef.current || !status || status.attendedToday) return
    attendingRef.current = true
    setAttending(true)
    try {
      const next = await postAttendance()
      applyStatus(next)
      // 이번 요청으로 처음 출석했을 때만 도장 효과 (이미 출석한 상태 응답은 reward null)
      if (next.reward) setStampedDay(attendanceToday(next))
    } catch (e) {
      if (isAxiosError(e) && e.response?.status === 409) {
        // 동시 중복 요청 — 다른 요청이 처리 중이니 현황만 다시 조회
        // 화면은 이미 그려져 있어 에러 화면 대신 토스트로 알린다
        if (!(await load())) {
          toast.error(
            '출석 현황을 불러오지 못했어요. 잠시 후 다시 시도해 주세요',
          )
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

  const monthLabel = status
    ? `${Number(attendanceToday(status).slice(5, 7))}월`
    : null

  const header = (
    <Header
      title="출석 체크"
      showBackButton
      trailing={
        monthLabel && (
          <span className="typo-body-c-03 text-brand-gray-100">
            {monthLabel}
          </span>
        )
      }
    />
  )

  const errorState = (
    <div className="flex flex-col items-center gap-3 px-4 py-20 text-center">
      <p className="typo-body-b-01 text-brand-gray-100">
        출석 현황을 불러오지 못했어요
      </p>
      <button
        type="button"
        onClick={() => void load()}
        className="typo-title-04 rounded-xl bg-primary px-5 py-2.5 text-primary-foreground"
      >
        다시 시도
      </button>
    </div>
  )

  let body: React.ReactNode
  if (status) {
    body = (
      <AttendanceView
        status={status}
        attending={attending}
        onAttend={handleAttend}
        dailyStreak={dailyStreak}
        stampedDay={stampedDay}
      />
    )
  } else if (loadFailed) {
    body = errorState
  } else {
    body = <Loading />
  }

  return (
    <div
      className={cn('flex min-h-screen flex-col bg-card', DESKTOP_PAGE_COLUMN)}
    >
      {header}
      {body}
    </div>
  )
}
