import { FORTUNES, MBTI_TYPES, type Mbti } from '@/constants/fortunes'

/** 사용자 프로필 MBTI 값이 운세 문구가 있는 16유형 중 하나인지 */
export function isMbti(value: unknown): value is Mbti {
  return (MBTI_TYPES as readonly string[]).includes(value as string)
}

/** FNV-1a 32bit 해시. 같은 문자열은 어느 기기에서나 같은 값 */
export function fnv1a(s: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    hash ^= s.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash >>> 0
}

/** 그날(KST yyyy-MM-dd)의 MBTI 운세 한 줄. 같은 MBTI·같은 날이면 항상 같은 문구 */
export function pickFortune(mbti: Mbti, date: string): string {
  const lines = FORTUNES[mbti]
  return lines[fnv1a(`${mbti}:${date}`) % lines.length]
}

/** 그날의 행운 선택(A/B). 같은 MBTI·같은 날이면 항상 같은 값 */
export function pickLuckyLabel(mbti: Mbti, date: string): 'A' | 'B' {
  return fnv1a(`${mbti}:${date}:luck`) % 2 === 0 ? 'A' : 'B'
}
