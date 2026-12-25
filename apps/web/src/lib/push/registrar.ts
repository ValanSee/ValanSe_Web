import type { PushDetail } from '@/types/push'

export const PUSH_TOKEN_KEY = 'valanse:push-token'

type Platform = 'android' | 'ios'

export interface RegistrarDeps {
  register: (
    token: string,
    platform: Platform,
    appVersion: number,
  ) => Promise<unknown>
  unlink: (token: string) => Promise<unknown>
  appVersion: number
}

export function readSavedPushToken(): string | null {
  try {
    return window.localStorage.getItem(PUSH_TOKEN_KEY)
  } catch {
    return null
  }
}

function saveToken(token: string) {
  try {
    window.localStorage.setItem(PUSH_TOKEN_KEY, token)
  } catch {
    // 저장 실패(사파리 프라이빗 등)는 무시
  }
}

function safeRegister(token: string, platform: Platform, deps: RegistrarDeps) {
  deps
    .register(token, platform, deps.appVersion)
    .catch((e) => console.warn('[push] 기기 등록 실패', e))
}

/** 앱이 보낸 `token` 이벤트: 저장하고 서버에 등록 */
export function handleNativeToken(detail: PushDetail, deps: RegistrarDeps) {
  if (detail.kind !== 'token') return
  saveToken(detail.token)
  safeRegister(detail.token, detail.platform, deps)
}

/** 로그아웃 → 로그인으로 바뀐 순간에만 저장된 토큰을 다시 등록(회원 연결) */
export function handleAuthChange(
  prevLogined: boolean,
  logined: boolean,
  platform: Platform,
  deps: RegistrarDeps,
) {
  if (prevLogined || !logined) return
  const token = readSavedPushToken()
  if (!token) return
  safeRegister(token, platform, deps)
}

/** `logout` 액션: 저장된 토큰의 회원 연결 해제. 실패해도 로그아웃을 막지 않는다 */
export function handleLogout(deps: RegistrarDeps) {
  const token = readSavedPushToken()
  if (!token) return
  deps.unlink(token).catch((e) => console.warn('[push] 기기 해제 실패', e))
}

/** `?from=push&type=..` 이면 type 과 쿼리를 지운 다음 주소를 돌려준다 */
export function stripPushQuery(
  pathname: string,
  search: string,
): { type: string; next: string } | null {
  const params = new URLSearchParams(search)
  if (params.get('from') !== 'push') return null
  const type = params.get('type') ?? ''
  params.delete('from')
  params.delete('type')
  const rest = params.toString()
  return { type, next: rest ? `${pathname}?${rest}` : pathname }
}
