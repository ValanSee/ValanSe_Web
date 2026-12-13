'use client'

import OAuthRedirect from '@/components/pages/oauth/_shared/oauthRedirect'
import { testLoginThunk } from '@/store/thunks/authThunks'

/**
 * 테스트 서버 전용 로그인 콜백. 테스트 로그인 버튼이 `?state=` 로 보낸다.
 * 키가 없는 배포(운영)에서는 로그인할 값이 없어 로그인 화면으로 돌아간다.
 */
function readTestCallback() {
  const params = new URLSearchParams(window.location.search)
  const key = process.env.NEXT_PUBLIC_TEST_LOGIN_KEY
  return {
    login: key ? testLoginThunk(key) : null,
    state: params.get('state'),
  }
}

export default function TestLoginRedirect() {
  return <OAuthRedirect method="test" readCallback={readTestCallback} />
}
