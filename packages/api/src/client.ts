import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'

/**
 * 앱(web · cms · toss)마다 다른 부분을 주입받는 설정.
 * 요청 함수(endpoints)는 이 설정만 바라보고, 토큰 저장소·로그아웃·화면 이동은 각 앱이 정한다.
 */
export interface ApiConfig {
  baseURL?: string
  /** 현재 accessToken. 없으면 null */
  getAccessToken: () => string | null
  /**
   * refreshToken 으로 accessToken 을 재발급하는 흐름(web · toss).
   * 없으면 401 을 onUnauthorized 로 넘긴다(cms).
   */
  refresh?: {
    getRefreshToken: () => string | null
    saveTokens: (access: string, refresh: string) => void
  }
  clearTokens?: () => void
  /** 재발급 불가 · 실패로 인증이 끊겼을 때 (예: 스토어 로그아웃) */
  onLogout?: () => void
  /** 재발급 요청(/auth/reissue) 자체가 실패했을 때 (예: 로그인 화면으로 이동) */
  onReissueRejected?: () => void
  /** refresh 가 없을 때 받은 401 처리 */
  onUnauthorized?: (error: AxiosError) => void
  /** 투표 성공(voted=true) 시 호출 — 취소는 호출하지 않는다 */
  onVoted?: () => void
}

let config: ApiConfig = { getAccessToken: () => null }

export function configureApi(next: ApiConfig) {
  config = next
  publicApi.defaults.baseURL = next.baseURL
  authApi.defaults.baseURL = next.baseURL
}

/** 테스트 · 내부 판단용 현재 설정 */
export function getApiConfig(): ApiConfig {
  return config
}

export const getAccessToken = () => config.getAccessToken()

const jsonHeaders = { 'Content-Type': 'application/json' }

/** 토큰 없이 보내는 공개 요청 */
export const publicApi = axios.create({ headers: jsonHeaders })

/** accessToken 을 붙이고, 만료 시 재발급을 시도하는 인증 요청 */
export const authApi = axios.create({ headers: jsonHeaders })

authApi.interceptors.request.use(
  (req) => {
    const token = config.getAccessToken()
    if (token && req.headers) {
      req.headers.Authorization = `Bearer ${token}`
    }
    return req
  },
  (error) => Promise.reject(error),
)

type RetryableConfig = InternalAxiosRequestConfig & { _retry?: boolean }

let isRefreshing = false // 현재 refresh 중인지 여부
let failedQueue: (() => void)[] = [] // refresh 중에 발생한 요청들 보관 큐

function endSession() {
  config.clearTokens?.()
  config.onLogout?.()
}

authApi.interceptors.response.use(
  (response) => response,

  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableConfig | undefined
    const refresh = config.refresh

    if (!refresh) {
      if (error.response?.status === 401) config.onUnauthorized?.(error)
      return Promise.reject(error)
    }

    if (!originalRequest) return Promise.reject(error)

    // refresh 토큰 재발급 API 호출 실패 시 -> 재시도 하지 않고 토큰 삭제, 로그아웃, 즉시 로그인 화면으로
    if (originalRequest.url?.includes('/auth/reissue')) {
      endSession()
      config.onReissueRejected?.()
      return Promise.reject(error)
    }

    // accessToken 만료 등으로 401 응답을 받은 경우
    if (error.response?.status === 401 && !originalRequest._retry) {
      // 이미 refresh 중이면 큐에 요청을 넣고 대기
      if (isRefreshing) {
        return new Promise((resolve) => {
          failedQueue.push(() => {
            resolve(authApi(originalRequest)) // 재발급 완료 후 다시 요청
          })
        })
      }

      originalRequest._retry = true
      isRefreshing = true

      try {
        const refreshToken = refresh.getRefreshToken()
        if (!refreshToken) {
          endSession()
          return Promise.reject(error)
        }

        const newAccessToken = await reissue(refreshToken)
        refresh.saveTokens(newAccessToken, refreshToken)

        // 큐에 쌓인 요청들 재실행
        failedQueue.forEach((cb) => cb())
        failedQueue = []

        return authApi(originalRequest)
      } catch (refreshError) {
        endSession()
        return Promise.reject(refreshError)
      } finally {
        isRefreshing = false
      }
    }

    return Promise.reject(error)
  },
)

/** 재발급 요청. 인터셉터가 쓰므로 client 에 둔다 (endpoints/auth 가 다시 내보냄) */
export const reissue = async (refreshToken: string): Promise<string> => {
  const response = await authApi.post<{ accessToken: string }>(
    '/auth/reissue',
    { refreshToken },
  )
  return response.data.accessToken
}

/** 테스트에서 모듈 상태를 초기화할 때만 쓴다 */
export function __resetRefreshStateForTest() {
  isRefreshing = false
  failedQueue = []
}
