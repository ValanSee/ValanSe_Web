import type { PushPermission } from './usePushPermission'

/** 매일 알림 안내 상태: 몇 번 보여줬는지, 마지막으로 '나중에'를 누른 시각 */
export interface DailyPromptState {
  shownCount: number
  laterAt: number | null
}

export const DAILY_PROMPT_KEY = 'valanse:push-daily-prompt'
export const COMMENT_PROMPT_KEY = 'valanse:push-comment-prompt'

/** '나중에' 뒤 다시 보여주기까지 */
export const DAILY_PROMPT_RETRY_MS = 7 * 24 * 60 * 60 * 1000
/** 매일 알림 안내는 최대 이 횟수까지만 */
export const DAILY_PROMPT_MAX_SHOWS = 3

const EMPTY_DAILY_STATE: DailyPromptState = { shownCount: 0, laterAt: null }

/** 투표가 반영된 직후 매일 알림 안내를 띄울지. dailyEnabled 는 서버 설정 */
export function shouldShowDailyPrompt(
  state: DailyPromptState,
  now: number,
  dailyEnabled: boolean,
): boolean {
  if (dailyEnabled) return false
  if (state.shownCount >= DAILY_PROMPT_MAX_SHOWS) return false
  if (state.laterAt !== null && now - state.laterAt < DAILY_PROMPT_RETRY_MS) {
    return false
  }
  return true
}

/** 글·댓글을 쓴 직후 댓글 알림 안내를 띄울지 (회원, 권한 미허용, 한 번만) */
export function shouldShowCommentPrompt(
  isMember: boolean,
  permission: PushPermission | null,
  shownBefore: boolean,
): boolean {
  return isMember && permission !== 'granted' && !shownBefore
}

export function readDailyPromptState(): DailyPromptState {
  try {
    const raw = window.localStorage.getItem(DAILY_PROMPT_KEY)
    if (!raw) return EMPTY_DAILY_STATE
    const parsed = JSON.parse(raw) as Partial<DailyPromptState>
    const shownCount = Number(parsed.shownCount)
    const laterAt = parsed.laterAt == null ? null : Number(parsed.laterAt)
    if (!Number.isFinite(shownCount)) return EMPTY_DAILY_STATE
    return {
      shownCount,
      laterAt: laterAt !== null && Number.isFinite(laterAt) ? laterAt : null,
    }
  } catch {
    return EMPTY_DAILY_STATE
  }
}

/** '나중에'(닫기 포함): 노출 횟수를 올리고 시각을 남긴다 */
export function recordDailyPromptLater(now: number): void {
  const prev = readDailyPromptState()
  const next: DailyPromptState = {
    shownCount: prev.shownCount + 1,
    laterAt: now,
  }
  try {
    window.localStorage.setItem(DAILY_PROMPT_KEY, JSON.stringify(next))
  } catch {
    // 저장 못 하면 다음에 다시 뜰 수 있을 뿐
  }
}

export function readCommentPromptShown(): boolean {
  try {
    return window.localStorage.getItem(COMMENT_PROMPT_KEY) === '1'
  } catch {
    return false
  }
}

export function markCommentPromptShown(): void {
  try {
    window.localStorage.setItem(COMMENT_PROMPT_KEY, '1')
  } catch {
    // 저장 못 하면 다음에 다시 뜰 수 있을 뿐
  }
}
