// 서버 비회원 투표용 ID(순수 UUID). 분석용 기기 ID(`anon-` 접두)는 anonymousId.ts — 서로 바꿔 쓰지 말 것
import { getAccessToken } from '@/utils/tokenUtils'

const ANON_ID_KEY = 'valanse_anon_id'
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** 서버는 UUID 형식이 아니면 400 → 손상·변조된 값은 없는 것으로 취급 */
const isValidAnonId = (v: string | null): v is string =>
  v !== null && v.length === 36 && UUID_RE.test(v)

/** 저장된 익명 ID를 읽는다(생성 안 함). 접근 실패 시 null */
export const getAnonId = (): string | null => {
  if (typeof window === 'undefined') return null
  try {
    const stored = window.localStorage.getItem(ANON_ID_KEY)
    return isValidAnonId(stored) ? stored : null
  } catch {
    return null
  }
}

/** 익명 ID를 읽고 없으면 만든다. localStorage 접근 실패·randomUUID 미지원이면 null (throw 안 함) */
export const getOrCreateAnonId = (): string | null => {
  if (typeof window === 'undefined') return null
  try {
    const existing = window.localStorage.getItem(ANON_ID_KEY)
    if (isValidAnonId(existing)) return existing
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
