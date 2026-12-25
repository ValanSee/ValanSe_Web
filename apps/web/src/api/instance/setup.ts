import { configureApi } from '@valanse/api'
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  saveTokens,
} from '@/utils/tokenUtils'
import { store } from '@/store/store'
import { logout } from '@/store/slices/authSlice'
import { entryHrefFromCurrentLocation } from '@/utils/authRedirect'
import { recordVoteForReview } from '@/utils/storeReview'
import { notifyPushPromptTrigger } from '@/lib/push/promptEvents'

/**
 * 웹 전용 동작을 @valanse/api 에 주입한다.
 * 요청 함수는 패키지에 있고, 토큰 저장소(localStorage) · 스토어 로그아웃 · /entry 이동 · 앱 리뷰 카운트는 웹이 정한다.
 * store · authSlice 와 순환 import 가 있어 콜백 안에서만 참조한다 (import 시점에 실행하지 않음).
 */
configureApi({
  baseURL: process.env.NEXT_PUBLIC_BASE_URL,
  getAccessToken,
  refresh: { getRefreshToken, saveTokens },
  clearTokens,
  onLogout: () => {
    store.dispatch(logout())
  },
  onReissueRejected: () => {
    window.location.replace(entryHrefFromCurrentLocation())
  },
  onVoted: () => {
    recordVoteForReview()
    notifyPushPromptTrigger('vote')
  },
})
