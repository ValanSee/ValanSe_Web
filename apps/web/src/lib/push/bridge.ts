import type { PushDetail } from '@/types/push'

/** 앱이 푸시 브리지를 지원하는 WebView 인가 (웹 브라우저·구버전 앱은 false) */
export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.__NATIVE_PUSH__ === true &&
    !!window.ReactNativeWebView
  )
}

function post(type: string) {
  if (!isPushSupported()) return
  window.ReactNativeWebView?.postMessage(JSON.stringify({ type }))
}

/** 앱에 알림 권한 요청 (결과는 `status` 이벤트로 돌아온다) */
export function requestPushPermission(): void {
  post('push:requestPermission')
}

/** 앱에 현재 알림 권한 상태 요청 (결과는 `status` 이벤트로 돌아온다) */
export function requestPushStatus(): void {
  post('push:getStatus')
}

/** 앱이 보내는 `nativePush` 이벤트 구독. 반환값은 구독 해제 함수 */
export function onNativePush(cb: (detail: PushDetail) => void): () => void {
  const handler = (e: Event) => cb((e as CustomEvent<PushDetail>).detail)
  window.addEventListener('nativePush', handler)
  return () => window.removeEventListener('nativePush', handler)
}
