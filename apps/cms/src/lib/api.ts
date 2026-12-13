import axios from 'axios'
import { authApi, configureApi, publicApi } from '@valanse/api'
import { clearToken, getToken } from './auth'
import { EXPIRED_QUERY } from './authConst'

/**
 * CMS 전용 동작을 @valanse/api 에 주입한다.
 * 관리자 토큰은 쿠키에 있고 재발급이 없어서, 401 이면 바로 로그인 화면으로 보낸다.
 */
configureApi({
  baseURL: process.env.NEXT_PUBLIC_BASE_URL,
  getAccessToken: getToken,
  clearTokens: clearToken,
  // 화면을 켜 둔 채 토큰이 만료되면 API 가 401(EXPIRED_TOKEN · INVALID_TOKEN)을 준다 → 바로 로그인 화면으로
  // 로그인 요청 자체의 401(아이디 · 비밀번호 오류)은 로그인 화면이 처리하므로 제외
  onUnauthorized: (error) => {
    const isLoginRequest = String(error.config?.url ?? '').includes(
      '/auth/admin/login',
    )
    if (
      !isLoginRequest &&
      typeof window !== 'undefined' &&
      !window.location.pathname.startsWith('/login')
    ) {
      clearToken()
      window.location.replace(`/login?${EXPIRED_QUERY}=1`)
    }
  },
})

/** 관리자 토큰을 붙이는 인스턴스 (단일 출처: packages/api/src/client.ts) */
export const api = authApi
export { publicApi }

/** 서버 GlobalExceptionHandler 는 { error, message } 형태로 응답한다 */
export function errorMessageOf(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as
      | { error?: string; message?: string }
      | undefined
    return data?.error ?? data?.message ?? err.message
  }
  return err instanceof Error ? err.message : fallback
}
