import { getAccessToken } from '@/utils/tokenUtils'

const ANON_ID_KEY = 'valanse_anon_id'

/** 저장된 익명 ID를 읽는다(생성 안 함). 접근 실패 시 null */
export const getAnonId = (): string | null => {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage.getItem(ANON_ID_KEY)
  } catch {
    return null
  }
}

/** 익명 ID를 읽고 없으면 만든다. localStorage 접근 실패·randomUUID 미지원이면 null (throw 안 함) */
export const getOrCreateAnonId = (): string | null => {
  if (typeof window === 'undefined') return null
  try {
    const existing = window.localStorage.getItem(ANON_ID_KEY)
    if (existing) return existing
    if (typeof window.crypto?.randomUUID !== 'function') return null
    const id = window.crypto.randomUUID()
    window.localStorage.setItem(ANON_ID_KEY, id)
    return id
  } catch {
    return null
  }
}

/** 로그인 토큰이 없고 익명 ID가 있을 때만 X-Anon-Id 헤더를 돌려준다 */
export const anonHeaders = (): Record<string, string> => {
  if (getAccessToken()) return {}
  const id = getAnonId()
  return id ? { 'X-Anon-Id': id } : {}
}
