// api instance
import { authApi, publicApi } from '../client'
// types
import { AppleLoginRequest, LoginResponse } from '../types/api/auth'

// 재발급은 인터셉터가 쓰므로 client 에 있다
export { reissue } from '../client'

export const login = async (code: string, redirectUri: string) => {
  try {
    const response = await publicApi.post<LoginResponse>('/auth/kakao/login', {
      code,
      redirectUri,
    })
    return response.data
  } catch (error) {
    throw error
  }
}

export const appleLogin = async (request: AppleLoginRequest) => {
  const response = await publicApi.post<LoginResponse>(
    '/auth/apple/login',
    request,
  )
  return response.data
}

/**
 * 테스트 서버 전용 로그인 — 서버에 auth.test-login.enabled 가 켜진 환경(dev)에만 엔드포인트가 있다.
 * 응답은 카카오 · Apple 로그인과 같다.
 */
export const testLogin = async (key: string) => {
  const response = await publicApi.post<LoginResponse>(
    '/auth/test/login',
    undefined,
    { headers: { 'X-Test-Login-Key': key } },
  )
  return response.data
}

export const logout = async () => {
  try {
    await authApi.post('/auth/logout')
  } catch (error) {
    throw error
  }
}

export const signout = async () => {
  try {
    await authApi.post('/auth/withdraw')
  } catch (error) {
    throw error
  }
}
