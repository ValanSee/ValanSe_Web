import type { PushSettings, PushSettingsUpdated } from '@/api/push'
import { buildConsentToast } from './consentToast'
import { shouldShowDailyPrompt, type DailyPromptState } from './promptPolicy'

export interface DecideDailyDeps {
  isSupported: () => boolean
  readToken: () => string | null
  readState: () => DailyPromptState
  getSettings: (token: string) => Promise<PushSettings>
}

/**
 * 투표 직후 매일 알림 안내를 띄울지. 앱 + 저장된 토큰 + 정책 통과 + 서버에서 아직 꺼짐일 때만.
 * 서버 조회가 실패하면 띄우지 않는다.
 */
export async function decideDailyPrompt(
  deps: DecideDailyDeps,
  now: number,
): Promise<boolean> {
  if (!deps.isSupported()) return false
  const token = deps.readToken()
  if (!token) return false
  if (!shouldShowDailyPrompt(deps.readState(), now, false)) return false
  try {
    const settings = await deps.getSettings(token)
    return shouldShowDailyPrompt(deps.readState(), now, settings.daily)
  } catch {
    return false
  }
}

export interface AcceptDailyDeps {
  updateSettings: (
    token: string,
    patch: { daily: true },
  ) => Promise<Pick<PushSettingsUpdated, 'dailyChangedAt'>>
  requestPermission: () => void
  toast: (message: string) => void
}

/** [받기]: 서버 설정을 먼저 저장하고, 성공하면 앱에 권한을 요청한다. 성공 여부를 돌려준다 */
export async function acceptDailyPrompt(
  token: string,
  deps: AcceptDailyDeps,
): Promise<boolean> {
  try {
    const res = await deps.updateSettings(token, { daily: true })
    deps.requestPermission()
    // 동의 기록 고지: 서버가 시각을 안 주면 지금(KST 날짜)으로 대신한다
    deps.toast(
      buildConsentToast(true, res.dailyChangedAt ?? new Date().toISOString()),
    )
    return true
  } catch (e) {
    console.warn('[push] 매일 알림 설정 저장 실패', e)
    deps.toast('알림 설정을 저장하지 못했어요. 잠시 후 다시 시도해 주세요')
    return false
  }
}
