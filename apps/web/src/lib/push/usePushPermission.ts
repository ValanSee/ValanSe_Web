import { useSyncExternalStore } from 'react'

export type PushPermission = 'granted' | 'denied' | 'undetermined'

let permission: PushPermission | null = null
const listeners = new Set<() => void>()

/** 앱이 보낸 `status` 이벤트 값을 저장 (PushRegistrar 가 호출) */
export function setPushPermission(next: PushPermission) {
  if (permission === next) return
  permission = next
  listeners.forEach((l) => l())
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

/** 최근 알려진 운영체제 알림 권한. 아직 모르거나 앱이 아니면 null */
export function usePushPermission(): PushPermission | null {
  return useSyncExternalStore(
    subscribe,
    () => permission,
    () => null,
  )
}
