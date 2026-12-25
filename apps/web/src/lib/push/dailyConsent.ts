import type { PushSettingsPatch, PushSettingsUpdated } from '@/api/push'
import { buildConsentToast } from './consentToast'

export const SAVE_FAILED =
  '알림 설정을 저장하지 못했어요. 잠시 후 다시 시도해 주세요'
export const LOGIN_NEEDED =
  '이 기기는 회원 계정에 연결돼 있어요. 로그인하면 설정할 수 있어요'

/** 저장 실패 시 보여줄 문구 (403 은 로그인 안내) */
export function saveErrorMessage(e: unknown): string {
  const status = (e as { response?: { status?: number } })?.response?.status
  return status === 403 ? LOGIN_NEEDED : SAVE_FAILED
}

export interface SaveDailyConsentDeps {
  updateSettings: (
    token: string,
    patch: PushSettingsPatch,
  ) => Promise<Pick<PushSettingsUpdated, 'dailyChangedAt'>>
  requestPermission: () => void
  toast: (message: string) => void
}

/**
 * 매일 알림 동의·거부를 서버에 저장한다 (안내 시트 [받기]와 설정 토글 공용).
 * 성공하면 고지 토스트를 띄우고, 켤 때는 저장 뒤에 앱 권한을 요청한다.
 * 동의 기록은 OS 권한과 별개의 법적 기록이라 권한이 거절돼도 유지한다.
 */
export async function saveDailyConsent(
  token: string,
  next: boolean,
  deps: SaveDailyConsentDeps,
): Promise<boolean> {
  try {
    const res = await deps.updateSettings(token, { daily: next })
    if (next) deps.requestPermission()
    // 서버가 시각을 안 주면 지금(KST 날짜)으로 대신한다
    deps.toast(
      buildConsentToast(next, res.dailyChangedAt ?? new Date().toISOString()),
    )
    return true
  } catch (e) {
    const status = (e as { response?: { status?: number } })?.response?.status
    if (status !== 403) console.warn('[push] 매일 알림 설정 저장 실패', e)
    deps.toast(saveErrorMessage(e))
    return false
  }
}
