import { configureApi } from '@valanse/api'

/**
 * 미니앱 전용 동작을 @valanse/api 에 주입한다.
 * 토큰은 웹과 섞이지 않게 별도 키로 localStorage 에 둔다 (오리진도 *.tossmini.com 으로 다름).
 * 토스 로그인(TossAuth.login → POST /auth/toss/login)은 백엔드 엔드포인트가 생기면 붙인다.
 */
const ACCESS_KEY = 'valanse_toss_access_token'
const REFRESH_KEY = 'valanse_toss_refresh_token'

const read = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export const saveTokens = (access: string, refresh: string) => {
  try {
    localStorage.setItem(ACCESS_KEY, access)
    localStorage.setItem(REFRESH_KEY, refresh)
  } catch {
    // 저장소를 못 쓰면 이번 세션만 비회원으로 동작
  }
}

const clearTokens = () => {
  try {
    localStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(REFRESH_KEY)
  } catch {
    // 무시
  }
}

configureApi({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  getAccessToken: () => read(ACCESS_KEY),
  refresh: { getRefreshToken: () => read(REFRESH_KEY), saveTokens },
  clearTokens,
  // 재발급이 끊기면 비회원 상태로 계속 쓴다 (다시 투표하면 비회원 투표)
})
