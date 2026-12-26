import { trackEvent } from '@/lib/analytics'

/**
 * 스토어 리뷰 유도.
 * - 마이 탭 '앱 평가하기': 플랫폼별 스토어 리뷰 화면으로 이동 (앱 WebView 는 http(s) 외 스킴을 OS 로 넘김)
 * - 투표 누적 후 자동 요청: 앱이 `__NATIVE_REVIEW__` 를 알릴 때만 네이티브 인앱 리뷰 창을 요청한다.
 *   Apple 5.6.1 은 자체 팝업으로 리뷰를 묻는 것을 금지하므로 웹에서 직접 묻는 UI 는 만들지 않는다.
 *   실제로 창을 띄울지는 OS 가 정한다 (iOS 는 365일에 최대 3회).
 */

export const IOS_WRITE_REVIEW_URL =
  'itms-apps://apps.apple.com/app/id6829772789?action=write-review'
export const ANDROID_REVIEW_URL = 'market://details?id=com.valanse'

/** 앱 → 웹 메시지 타입 (ValanSe_Native App.tsx 와 같은 값) */
export const REQUEST_REVIEW_MESSAGE_TYPE = 'valanse:request-review'

/** 이 횟수만큼 투표한 뒤 처음 요청 */
export const REVIEW_PROMPT_VOTE_THRESHOLD = 5
/** 한 번 요청한 뒤 다시 요청하기까지 */
export const REVIEW_PROMPT_COOLDOWN_MS = 90 * 24 * 60 * 60 * 1000
/** 결과 화면을 먼저 보여주고 창을 띄운다 */
const REVIEW_PROMPT_DELAY_MS = 1500

const VOTE_COUNT_KEY = 'valanse:review-vote-count'
const LAST_PROMPT_KEY = 'valanse:review-last-prompt-at'

/** 앱 플랫폼의 리뷰 화면. iOS 앱 이전 버전(Android 만 존재)은 값이 없어 Play 로 본다 */
export function getStoreReviewUrl(): string {
  return window.__APP_PLATFORM__ === 'ios'
    ? IOS_WRITE_REVIEW_URL
    : ANDROID_REVIEW_URL
}

export function openStoreReview() {
  trackEvent('store_review_open', { source: 'my_menu' })
  window.location.href = getStoreReviewUrl()
}

function readNumber(key: string): number {
  const value = Number(window.localStorage.getItem(key))
  return Number.isFinite(value) ? value : 0
}

/**
 * 투표가 새로 반영될 때 호출. 누적 횟수가 기준을 넘고 쿨다운이 지났으면 네이티브 리뷰 창을 요청한다.
 * 저장소 접근 실패(사파리 프라이빗 등)는 투표 흐름을 막지 않도록 무시한다.
 * 이번 투표에서 리뷰 요청을 예약했으면 true (다른 안내 시트와 겹치지 않게 호출부가 쓴다).
 */
export function recordVoteForReview(now: number = Date.now()): boolean {
  if (typeof window === 'undefined') return false
  try {
    const count = readNumber(VOTE_COUNT_KEY) + 1
    window.localStorage.setItem(VOTE_COUNT_KEY, String(count))

    if (!window.__NATIVE_REVIEW__ || !window.ReactNativeWebView) return false
    if (count < REVIEW_PROMPT_VOTE_THRESHOLD) return false
    if (now - readNumber(LAST_PROMPT_KEY) < REVIEW_PROMPT_COOLDOWN_MS) {
      return false
    }

    window.localStorage.setItem(LAST_PROMPT_KEY, String(now))
    window.setTimeout(() => {
      window.ReactNativeWebView?.postMessage(
        JSON.stringify({ type: REQUEST_REVIEW_MESSAGE_TYPE }),
      )
      trackEvent('store_review_prompt', { vote_count: count })
    }, REVIEW_PROMPT_DELAY_MS)
    return true
  } catch {
    // 측정·저장 실패는 무시
    return false
  }
}
