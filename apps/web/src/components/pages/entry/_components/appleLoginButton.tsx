'use client'

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Icon } from '@/components/ui/icon'
import { safeRedirectPath } from '@/utils/authRedirect'
import {
  AppleLoginCanceledError,
  canUseAppleLogin,
  requestAppleCredential,
  savePendingAppleLogin,
} from '@/utils/appleLogin'

/**
 * Apple 로그인 (App Store 심사 4.8: 카카오 같은 제3자 로그인이 있으면 함께 제공).
 * iOS 앱은 네이티브 창, 브라우저는 Apple JS 팝업으로 인증 값을 받아 콜백 화면에서 서버 로그인한다.
 */
function AppleLoginButton() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const safeReturn = safeRedirectPath(searchParams.get('redirect'))

  // 기본은 보이게 렌더 (늦게 나타나며 위 로고·슬로건을 밀어 올리지 않도록).
  // Android 앱 WebView 는 layout.tsx 인라인 스크립트가 첫 페인트 전에 html[data-android-app] 을 붙여 CSS 로 숨긴다 (globals.css).
  // 사전 주입이 늦어 스크립트가 놓친 경우를 위해 마운트 후 한 번 더 확인해 숨김
  const [visible, setVisible] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (canUseAppleLogin()) return
    document.documentElement.setAttribute('data-android-app', '')
    setVisible(false)
  }, [])

  if (!visible) return null

  const goApple = async () => {
    setError(null)
    setPending(true)
    try {
      const credential = await requestAppleCredential()
      savePendingAppleLogin(credential)
      const state = safeReturn ? `?state=${encodeURIComponent(safeReturn)}` : ''
      // 엔트리 히스토리를 덮어써 로그인 후 뒤로가기 시 반복 방지 (카카오와 동일)
      router.replace(`/oauth/apple/redirect${state}`)
    } catch (err) {
      setPending(false)
      if (!(err instanceof AppleLoginCanceledError)) {
        setError('Apple 로그인에 실패했어요. 다시 시도해 주세요.')
      }
    }
  }

  return (
    <div
      data-apple-login
      className="flex w-full flex-col items-center gap-ds-2"
    >
      <button
        type="button"
        onClick={goApple}
        disabled={pending}
        className="typo-label-02 flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-brand-black font-semibold text-white hover:brightness-110 disabled:opacity-60"
      >
        <Icon icon="ri:apple-fill" width={24} aria-hidden />
        Apple로 시작하기
      </button>
      {error && (
        <p role="alert" className="typo-label-03 text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

export default AppleLoginButton
