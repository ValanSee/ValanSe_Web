/**
 * GA4 (웹 스트림 "valanse web"). 앱은 WebView 라 같은 태그로 수집되고 platform 으로 구분한다.
 * 태그 로드는 app/layout.tsx GA_INIT_SCRIPT — 운영 도메인(valanse.kr)에서만 window.gtag 가 생긴다.
 */
export const GA_MEASUREMENT_ID = 'G-40G3Q6FDX7'

/** GA4 추천 이벤트 이름(share · login · sign_up)은 그대로, 나머지는 서비스 전용 */
export type AnalyticsEventName =
  | 'share'
  | 'vote'
  /** 비로그인 상태에서 투표 선택지를 눌러 로그인으로 보내진 경우 */
  | 'vote_attempt'
  | 'login'
  | 'sign_up'
  | 'onboarding_complete'
  | 'comment'
  | 'create_vote'
  /** 글쓰기 폼에서 첫 입력·주제 선택·이미지 선택 시 1회 */
  | 'create_start'
  /** 글쓰기 '완료'를 탭한 경우 (valid·missing 파라미터) */
  | 'create_submit'
  /** 글쓰기 업로드가 실패한 경우 (status 파라미터) */
  | 'create_fail'
  /** 투표 결과 아래 '밸런스 게임 만들기' 카드 클릭 (vote_id) */
  | 'create_cta_click'
  /** 투표 누적 후 앱에 네이티브 리뷰 창을 요청 (utils/storeReview.ts) */
  | 'store_review_prompt'
  /** 마이 탭 '앱 평가하기'로 스토어 리뷰 화면을 연 경우 */
  | 'store_review_open'
  /** 비회원이 잠긴 통계의 '가입하고 결과 보기' 를 누른 경우 */
  | 'stats_unlock_click'
  /** 친구 비교 링크(?from=)로 투표 상세에 들어온 경우 */
  | 'share_landing'
  /** 투표 후 친구와 선택을 비교해 결과(같음/다름)를 본 경우 */
  | 'share_compare'
  /** 푸시 알림을 탭해 들어온 경우 (type: daily|comment|reply) */
  | 'push_open'
  /** 알림 권한 안내 시트 응답 (kind: daily|comment, result: accept|later|denied) */
  | 'push_optin'

type AnalyticsParams = Record<string, string | number | boolean | undefined>

export const isAppWebView = () =>
  typeof window !== 'undefined' &&
  Boolean(window.ReactNativeWebView || window.__ANDROID_BRIDGE_READY__)

export const trackEvent = (
  name: AnalyticsEventName,
  params: AnalyticsParams = {},
) => {
  if (typeof window === 'undefined' || !window.gtag) return
  try {
    window.gtag('event', name, {
      ...params,
      platform: isAppWebView() ? 'app' : 'web',
    })
  } catch {
    // 측정 실패가 사용자 동작을 막지 않도록 무시
  }
}

/** 공유 링크에 붙이는 UTM — 되돌아온 방문을 GA 세션 소스(share / 공유 방식)로 집계 */
export const withShareUtm = (url: string, medium: string) => {
  try {
    const u = new URL(url)
    u.searchParams.set('utm_source', 'share')
    u.searchParams.set('utm_medium', medium)
    return u.toString()
  } catch {
    return url
  }
}
