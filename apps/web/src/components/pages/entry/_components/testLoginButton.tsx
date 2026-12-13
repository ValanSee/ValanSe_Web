'use client'

import { useSearchParams } from 'next/navigation'
import { safeRedirectPath } from '@/utils/authRedirect'
import { isTestLoginEnabled } from '@/api/testLogin'

/**
 * 테스트 서버 전용 로그인 버튼 — NEXT_PUBLIC_TEST_LOGIN_ENABLED=true 인 배포(develop)에서만 보인다.
 * 카카오 없이 서버의 고정 테스트 회원으로 로그인한다. 비밀 키는 /api/test-login 이 서버에서만 붙인다.
 */
function TestLoginButton() {
  const searchParams = useSearchParams()

  if (!isTestLoginEnabled()) return null

  const safeReturn = safeRedirectPath(searchParams.get('redirect'))
  const href = `/oauth/test/redirect${safeReturn ? `?state=${encodeURIComponent(safeReturn)}` : ''}`

  const goTestLogin = () => {
    // 카카오 버튼과 같이 엔트리 히스토리를 덮어써 로그인 후 뒤로가기 반복 방지
    window.location.replace(href)
  }

  return (
    <button
      type="button"
      onClick={goTestLogin}
      className="typo-label-02 flex h-14 w-full items-center justify-center rounded-xl border border-dashed border-brand-gray-100 font-semibold text-brand-gray-200 hover:bg-brand-gray-50"
    >
      테스트 계정으로 로그인 (테스트 서버 전용)
    </button>
  )
}

export default TestLoginButton
