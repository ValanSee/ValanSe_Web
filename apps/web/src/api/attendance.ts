import { authApi } from '@/api/instance/authApi'
import type { AttendanceStatus } from '@/types/attendance'

/**
 * 내 출석 현황 조회 (로그인 필요).
 * from/to(yyyy-MM-dd) 기본값은 서버에서 오늘-13 ~ 오늘, 범위는 최대 62일.
 */
export async function fetchAttendanceMe(
  from?: string,
  to?: string,
): Promise<AttendanceStatus> {
  const res = await authApi.get<AttendanceStatus>('/attendance/me', {
    params: { from, to },
  })
  return res.data
}

/** 오늘 출석 체크. 이미 출석했으면 reward null 로 현재 상태를 돌려준다 (동시 중복 요청은 409) */
export async function postAttendance(): Promise<AttendanceStatus> {
  const res = await authApi.post<AttendanceStatus>('/attendance')
  return res.data
}
