import { useEffect, useState } from 'react'
import { fetchAttendanceMe } from '@/api/attendance'
import {
  ATTENDED_EVENT,
  attendanceCacheKey,
  markAttendedToday,
} from '@/components/pages/attendance/attendanceCopy'
import { kstTodayString } from '@/components/pages/today/todayDate'

/** 날짜별 조회 진행 중 Promise — 모바일 헤더와 GNB 가 동시에 마운트돼도 요청은 한 번 */
const inFlight = new Map<string, Promise<boolean>>()

function fetchAttendedOnce(today: string): Promise<boolean> {
  const existing = inFlight.get(today)
  if (existing) return existing
  const promise = fetchAttendanceMe(today, today)
    .then((status) => {
      if (status.attendedToday) markAttendedToday(today)
      return status.attendedToday
    })
    .finally(() => inFlight.delete(today))
  inFlight.set(today, promise)
  return promise
}

/**
 * 오늘(KST) 출석했는지. 홈 출석 점용.
 * - null: 모름(비로그인·조회 전·조회 실패) → 점을 그리지 않는다
 * - sessionStorage 에 오늘 키가 있으면 요청 없이 true, 없으면 한 번만 조회한다
 * - 출석 페이지에서 출석하면 `valanse:attended` 이벤트로 바로 true (레이아웃에 남는 GNB 용)
 * 마운트 후 effect 에서만 읽어 SSR 마크업과 어긋나지 않는다.
 */
export function useAttendedToday(isLoggedIn: boolean): boolean | null {
  const [attended, setAttended] = useState<boolean | null>(null)
  // 앱을 켜 둔 채 KST 자정을 넘기면 날짜가 바뀐다 — 돌아왔을 때(visible·focus) 갱신
  const [today, setToday] = useState(() => kstTodayString())

  useEffect(() => {
    const syncToday = () => {
      if (document.visibilityState === 'hidden') return
      setToday(kstTodayString())
    }
    document.addEventListener('visibilitychange', syncToday)
    window.addEventListener('focus', syncToday)
    return () => {
      document.removeEventListener('visibilitychange', syncToday)
      window.removeEventListener('focus', syncToday)
    }
  }, [])

  useEffect(() => {
    if (!isLoggedIn) {
      setAttended(null)
      return
    }
    const onAttended = (e: Event) => {
      if ((e as CustomEvent<string>).detail === today) setAttended(true)
    }
    window.addEventListener(ATTENDED_EVENT, onAttended)

    let cancelled = false
    let cached = false
    try {
      cached = sessionStorage.getItem(attendanceCacheKey(today)) === '1'
    } catch {
      // 저장소를 못 읽으면 조회로 진행
    }
    if (cached) {
      setAttended(true)
    } else {
      setAttended(null)
      fetchAttendedOnce(today)
        .then((value) => {
          if (!cancelled) setAttended(value)
        })
        .catch(() => {
          // 실패하면 점 없음 (서버 미배포·네트워크 오류 포함)
          if (!cancelled) setAttended(null)
        })
    }
    return () => {
      cancelled = true
      window.removeEventListener(ATTENDED_EVENT, onAttended)
    }
  }, [isLoggedIn, today])

  return attended
}
