// features/auth/authThunks.ts
import {
  loginStart,
  loginSuccess,
  loginFailure,
  logout,
} from '../slices/authSlice'
import { resetMember } from '../slices/memberSlice'
import { AppDispatch } from '../store'
import { getRefreshToken } from '@/utils/tokenUtils'
import { saveTokens, clearTokens } from '@/utils/tokenUtils'
import { reissue } from '@/api/auth'
import { logout as logoutApi } from '@/api/auth'
import { appleLogin, login } from '@/api/auth'
import { requestTestLogin } from '@/api/testLogin'
import { claimAnonymousVotes } from '@/api/votes'
import { getAnonId } from '@/utils/anonId'
import { clearCreateDraft } from '@/utils/createDraft'
import { AppleLoginRequest, LoginResponse } from '@/types/api/auth'

const CLAIM_TIMEOUT_MS = 3000

/**
 * 비회원 투표를 회원 계정으로 이전한다. 로그인 직후 상세가 회원 기준 hasVoted 를
 * 다시 읽으므로 loginSuccess 전에 끝나야 한다. 실패·지연은 로그인을 막지 않는다
 */
const claimAnonymousVotesSafely = async () => {
  const anonId = getAnonId()
  if (!anonId) return
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      claimAnonymousVotes(anonId),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('claim timeout')),
          CLAIM_TIMEOUT_MS,
        )
      }),
    ])
  } catch (err) {
    console.warn('비회원 투표 이전 실패', err)
  } finally {
    clearTimeout(timer)
  }
}

/** 소셜 로그인 공통: 서버 로그인 응답의 토큰을 저장하고 로그인 상태로 만든다 */
const socialLoginThunk =
  (request: () => Promise<LoginResponse>) => async (dispatch: AppDispatch) => {
    try {
      dispatch(loginStart())
      const res = await request()
      saveTokens(res.accessToken, res.refreshToken) // localstorage 에 토큰 저장
      await claimAnonymousVotesSafely()
      dispatch(loginSuccess({ userId: res.id }))
    } catch (err: unknown) {
      if (err instanceof Error) {
        dispatch(loginFailure(err.message))
      } else {
        dispatch(loginFailure('Unknown error'))
      }
      throw err
    }
  }

export const loginThunk = (code: string, redirectUri: string) =>
  socialLoginThunk(() => login(code, redirectUri))

export const appleLoginThunk = (request: AppleLoginRequest) =>
  socialLoginThunk(() => appleLogin(request))

/** 테스트 서버 전용 (NEXT_PUBLIC_TEST_LOGIN_ENABLED=true 인 배포에서만 버튼이 보임) */
export const testLoginThunk = () => socialLoginThunk(requestTestLogin)

export const reissueThunk = () => async (dispatch: AppDispatch) => {
  try {
    const currentRefreshToken = getRefreshToken() // localstorage 에서 현재 refreshToken 가져오기
    if (!currentRefreshToken) {
      throw new Error('Refresh token not found')
    }
    const res = await reissue(currentRefreshToken)
    saveTokens(res, currentRefreshToken)
    return res
  } catch (err: unknown) {
    clearTokens()
    dispatch(logout())
    throw err
  }
}

export const logoutThunk = () => async (dispatch: AppDispatch) => {
  try {
    await logoutApi()
  } catch {
    // 로그아웃 API 실패해도 로컬 상태는 정리
  } finally {
    dispatch(logout())
    dispatch(resetMember())
    clearTokens()
    // 직접 로그아웃·탈퇴 때만 지운다 (세션 만료로 재로그인할 때는 작성 중 글을 살린다)
    clearCreateDraft()
  }
}

/**
 * 로컬 로그인 상태(Redux · 토큰)만 정리.
 * 회원 탈퇴는 완료 안내를 보여준 뒤에 호출한다 — 먼저 토큰을 지우면
 * (auth) AuthGuard 가 화면을 로딩으로 바꿔 완료 팝업이 사라진다
 */
export const clearSession = () => (dispatch: AppDispatch) => {
  dispatch(logout())
  dispatch(resetMember())
  clearTokens()
  // 직접 로그아웃·탈퇴 때만 지운다 (세션 만료로 재로그인할 때는 작성 중 글을 살린다)
  clearCreateDraft()
}
