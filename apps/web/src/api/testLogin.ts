import type { LoginResponse } from '@/types/api/auth'

/** 테스트 서버에서만 켜지는 기능인지 (버튼 표시 · 콜백 처리 기준). 키는 서버 전용이라 여기서 보지 않는다 */
export const isTestLoginEnabled = () =>
  process.env.NEXT_PUBLIC_TEST_LOGIN_ENABLED === 'true'

/**
 * 테스트 로그인. 같은 Next 앱의 Route Handler(/api/test-login)가 비밀 키를 붙여 백엔드를 대신 부르므로
 * 백엔드용 axios 인스턴스가 아니라 fetch 를 그대로 쓴다. 응답은 카카오 · Apple 로그인과 같다.
 */
export async function requestTestLogin(): Promise<LoginResponse> {
  const res = await fetch('/api/test-login', {
    method: 'POST',
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`테스트 로그인 실패 (${res.status})`)
  return (await res.json()) as LoginResponse
}
