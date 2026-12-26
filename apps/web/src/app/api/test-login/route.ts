import { NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' }

/**
 * POST /api/test-login — 테스트 서버 전용 로그인 중계.
 * 비밀 키(TEST_LOGIN_KEY, 서버 전용 환경 변수)를 브라우저에 노출하지 않으려고 Next 서버가 대신 백엔드를 부른다.
 * 키가 없는 배포(운영)에서는 엔드포인트가 없는 것처럼 404.
 */
export async function POST() {
  const key = process.env.TEST_LOGIN_KEY
  const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL ?? '').replace(/\/+$/, '')
  if (!key || !baseUrl) {
    return NextResponse.json(
      { error: 'Not Found' },
      { status: 404, headers: NO_STORE },
    )
  }

  try {
    const res = await fetch(`${baseUrl}/auth/test/login`, {
      method: 'POST',
      headers: { 'X-Test-Login-Key': key },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    })
    const body = await res.json().catch(() => ({}))
    // 백엔드 응답(토큰 또는 에러)을 그대로 돌려준다
    return NextResponse.json(body, { status: res.status, headers: NO_STORE })
  } catch (error) {
    console.error('[test-login] 백엔드 호출 실패', error)
    return NextResponse.json(
      { error: '테스트 로그인 서버에 연결하지 못했어요' },
      { status: 502, headers: NO_STORE },
    )
  }
}
