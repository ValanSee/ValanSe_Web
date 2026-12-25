import type { PushSettings } from '@/api/push'
import { PERMISSION_NOTICE } from './settingsModel'
import type { PushPermission } from './usePushPermission'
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

export interface OptinStatusDeps {
  track: (kind: 'daily' | 'comment', result: 'denied') => void
  toast: (message: string) => void
}

/** [받기] 뒤 앱이 알려 준 권한 결과: 거절이면 측정하고 휴대폰 설정 안내를 띄운다 */
export function handleOptinStatus(
  kind: 'daily' | 'comment',
  permission: PushPermission,
  deps: OptinStatusDeps,
) {
  if (permission !== 'denied') return
  deps.track(kind, 'denied')
  deps.toast(PERMISSION_NOTICE)
}
