import { ATTENDANCE_CACHE_PREFIX } from '@/components/pages/attendance/attendanceCopy'

const ACCESS_KEY = 'access_token'
const REFRESH_KEY = 'refresh_token'

const isLocalStorageAvailable = () => {
  try {
    return typeof window !== 'undefined' && window.localStorage
  } catch {
    return false
  }
}

export const saveTokens = (access: string, refresh: string) => {
  if (!isLocalStorageAvailable()) return
  try {
    localStorage.setItem(ACCESS_KEY, access)
    localStorage.setItem(REFRESH_KEY, refresh)
  } catch (error) {
    console.error('Failed to save tokens:', error)
  }
}

export const getAccessToken = () => {
  if (!isLocalStorageAvailable()) return null
  try {
    return localStorage.getItem(ACCESS_KEY)
  } catch (error) {
    console.error('Failed to get access token:', error)
    return null
  }
}

export const getRefreshToken = () => {
  if (!isLocalStorageAvailable()) return null
  try {
    return localStorage.getItem(REFRESH_KEY)
  } catch (error) {
    console.error('Failed to get refresh token:', error)
    return null
  }
}

export const clearTokens = () => {
  if (!isLocalStorageAvailable()) return
  try {
    localStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(REFRESH_KEY)
  } catch (error) {
    console.error('Failed to clear tokens:', error)
  }
  // 출석 완료 캐시는 계정별 정보라 로그아웃 때 같이 지운다 (같은 탭에서 다른 계정이 이어받지 않게)
  try {
    Object.keys(sessionStorage)
      .filter((key) => key.startsWith(ATTENDANCE_CACHE_PREFIX))
      .forEach((key) => sessionStorage.removeItem(key))
  } catch {
    // 저장소를 못 다루면 무시
  }
  // 출석 시트 "오늘은 그만 보기"도 계정 단위 의도라 같이 지운다 (운세 펼침은 기기 단위라 둔다)
  try {
    localStorage.removeItem('attendanceSheetDismissed')
    // 주간 랭킹 입상 축하 팝업 "봤음" 표시도 계정 단위라 같이 지운다
    localStorage.removeItem('rankingRewardSeen')
    // 작성 중 글(임시저장)도 계정 단위 — 키는 createDraft.ts 의 CREATE_DRAFT_KEY (순환 import 피하려 문자열로 둠)
    localStorage.removeItem('valanse:create-draft')
  } catch {
    // 저장소를 못 다루면 무시
  }
}
