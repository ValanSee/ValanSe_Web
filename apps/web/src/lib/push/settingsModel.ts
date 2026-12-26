import type {
  PushSettings,
  PushSettingsPatch,
  PushSettingsUpdated,
} from '@/api/push'
import { saveDailyConsent, saveErrorMessage } from './dailyConsent'
import type { PushPermission } from './usePushPermission'

export type SettingKey = 'daily' | 'comment' | 'reply'

export interface SettingToggle {
  key: SettingKey
  label: string
  checked: boolean
}

export type NotificationSettingsView =
  /** 앱이 아님 — 안내만 */
  | { kind: 'unsupported' }
  /** 앱이지만 기기 토큰을 아직 못 받음 (API 호출 없음) */
  | { kind: 'waiting-token' }
  | { kind: 'loading' }
  /** 설정 조회 실패 — 다시 시도 버튼 */
  | { kind: 'error' }
  /** 비회원이 회원 소유 기기로 조회해 403 — 재시도로는 해결 안 됨, 로그인 안내 */
  | { kind: 'login-needed' }
  | { kind: 'ready'; showPermissionNotice: boolean; toggles: SettingToggle[] }

export const PERMISSION_NOTICE = '휴대폰 설정에서 알림을 켜 주세요'

const LABELS: Record<SettingKey, string> = {
  daily: '매일 알림 (출석·오늘의 밸런스)',
  comment: '내 글에 달린 댓글',
  reply: '내 댓글에 달린 답글',
}

export interface ViewInput {
  isApp: boolean
  isMember: boolean
  hasToken: boolean
  permission: PushPermission | null
  settings: PushSettings | null
  /** 설정 조회가 실패한 상태 */
  loadFailed?: boolean
  /** 조회 실패가 403 (회원 소유 기기) */
  loadForbidden?: boolean
}

export type MemberStatus = 'member' | 'guest' | 'pending'

/**
 * 회원 여부. redux 로그인 상태가 기준이다.
 * 로그인 상태가 아닌데 토큰이 남아 있으면 앱 시작 복구(AuthBootstrap)가 끝나기 전이라 판단을 미룬다.
 */
export function resolveIsMember(input: {
  isLogined: boolean
  hasAccessToken: boolean
}): MemberStatus {
  if (input.isLogined) return 'member'
  return input.hasAccessToken ? 'pending' : 'guest'
}

export function buildNotificationSettingsView(
  input: ViewInput,
): NotificationSettingsView {
  if (!input.isApp) return { kind: 'unsupported' }
  if (!input.hasToken) return { kind: 'waiting-token' }
  const { settings } = input
  if (!settings) {
    if (!input.loadFailed) return { kind: 'loading' }
    return { kind: input.loadForbidden ? 'login-needed' : 'error' }
  }
  const keys: SettingKey[] = input.isMember
    ? ['daily', 'comment', 'reply']
    : ['daily']
  return {
    kind: 'ready',
    // 앱의 status 응답 전(null)에는 깜빡이지 않게 숨긴다
    showPermissionNotice:
      input.permission !== null && input.permission !== 'granted',
    toggles: keys.map((key) => ({
      key,
      label: LABELS[key],
      checked: settings[key] ?? false,
    })),
  }
}

export interface ToggleDeps {
  updateSettings: (
    token: string,
    patch: PushSettingsPatch,
  ) => Promise<Pick<PushSettingsUpdated, 'dailyChangedAt'>>
  requestPermission: () => void
  toast: (message: string) => void
}

export interface ToggleArgs {
  token: string
  key: SettingKey
  next: boolean
  /** 토글하기 전 설정 (실패 시 이 값으로 되돌린다) */
  settings: PushSettings
}

export type ToggleResult = { ok: boolean; settings: PushSettings }

/**
 * 토글 하나를 서버에 저장한다. 성공이면 바뀐 설정, 실패면 이전 설정(롤백)을 돌려준다.
 * 매일 알림은 `saveDailyConsent` 로 고지 토스트·권한 요청까지 처리한다.
 */
export async function toggleNotificationSetting(
  { token, key, next, settings }: ToggleArgs,
  deps: ToggleDeps,
): Promise<ToggleResult> {
  if (key === 'daily') {
    const ok = await saveDailyConsent(token, next, deps)
    return { ok, settings: ok ? { ...settings, daily: next } : settings }
  }
  try {
    await deps.updateSettings(token, { [key]: next })
    return { ok: true, settings: { ...settings, [key]: next } }
  } catch (e) {
    if ((e as { response?: { status?: number } })?.response?.status !== 403)
      console.warn('[push] 알림 설정 저장 실패', e)
    deps.toast(saveErrorMessage(e))
    return { ok: false, settings }
  }
}
