import { useEffect, useState } from 'react'
import { fetchAttendanceMe } from '@/api/attendance'
import {
  attendanceCacheKey,
  markAttendedToday,
} from '@/components/pages/attendance/attendanceCopy'
import { kstTodayString } from '@/components/pages/today/todayDate'

/**
 * 오늘(KST) 출석했는지. 홈 출석 점용.
 * - null: 모름(비로그인·조회 전·조회 실패) → 점을 그리지 않는다
 * - sessionStorage 에 오늘 키가 있으면 요청 없이 true, 없으면 한 번만 조회해 출석했으면 키를 남긴다
 * 마운트 후 effect 에서만 읽어 SSR 마크업과 어긋나지 않는다.
 */
export function useAttendedToday(isLoggedIn: boolean): boolean | null {
  const [attended, setAttended] = useState<boolean | null>(null)

  useEffect(() => {
    if (!isLoggedIn) {
      setAttended(null)
      return
    }
    const today = kstTodayString()
    try {
      if (sessionStorage.getItem(attendanceCacheKey(today)) === '1') {
        setAttended(true)
        return
      }
    } catch {
      // 저장소를 못 읽으면 조회로 진행
    }
    let cancelled = false
    fetchAttendanceMe(today, today)
      .then((status) => {
        if (cancelled) return
        if (status.attendedToday) markAttendedToday(today)
        setAttended(status.attendedToday)
      })
      .catch(() => {
        // 실패하면 점 없음 (서버 미배포·네트워크 오류 포함)
        if (!cancelled) setAttended(null)
      })
    return () => {
      cancelled = true
    }
  }, [isLoggedIn])

  return attended
}
