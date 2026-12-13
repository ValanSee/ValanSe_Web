export type PickLabel = 'A' | 'B' | 'C' | 'D'

const PICK_LABELS: readonly string[] = ['A', 'B', 'C', 'D']

const isPickLabel = (v: string | null): v is PickLabel =>
  v !== null && PICK_LABELS.includes(v)

/** 쿼리 `from` 값이 정확히 대문자 'A'~'D' 중 하나이고 해당 라벨 선택지가 있을 때만 반환 */
export const parseFromLabel = (
  raw: string | null,
  labels: string[],
): PickLabel | null => {
  if (isPickLabel(raw) && labels.includes(raw)) return raw
  return null
}

/** 마지막 글자 받침 유무로 을/를 선택. 한글이 아니면 '을(를)' */
export const objectParticle = (word: string): '을' | '를' | '을(를)' => {
  const code = word.charCodeAt(word.length - 1)
  if (Number.isNaN(code) || code < 0xac00 || code > 0xd7a3) return '을(를)'
  return (code - 0xac00) % 28 !== 0 ? '을' : '를'
}

export type PickStanding = 'minority' | 'majority' | 'half' | 'unknown'

/** 참여자 5명 미만이면 unknown. 과반 미만 소수파, 초과 다수파, 동수 반반 */
export const getPickStanding = (
  voteCount: number,
  total: number,
): { standing: PickStanding; percent: number } => {
  const percent = total > 0 ? Math.round((voteCount / total) * 100) : 0
  if (total < 5) return { standing: 'unknown', percent }
  if (voteCount * 2 < total) return { standing: 'minority', percent }
  if (voteCount * 2 > total) return { standing: 'majority', percent }
  return { standing: 'half', percent }
}

/** 내 선택 한 줄 요약 (공유 비교 화면용) */
export const myPickLine = (
  label: string,
  content: string,
  voteCount: number,
  total: number,
): string => {
  const { standing, percent } = getPickStanding(voteCount, total)
  const base = `나는 ${label} ${content}`
  if (standing === 'minority') return `${base} — ${percent}%만 고른 소수파`
  if (standing === 'majority') return `${base} — ${percent}%가 고른 다수파`
  if (standing === 'half') return `${base} — 반반으로 갈렸어요`
  return base
}

/** 내 선택을 공유할 때 쓰는 문구 */
export const mySharePickText = (
  content: string,
  voteCount: number,
  total: number,
): string => {
  const { standing, percent } = getPickStanding(voteCount, total)
  const base = `나는 ${content} 골랐는데`
  if (standing === 'minority') return `${base}(소수파 ${percent}%) 너는?`
  if (standing === 'majority') return `${base}(다수파 ${percent}%) 너는?`
  if (standing === 'half') return `${base}(반반) 너는?`
  return `${base} 너는?`
}

/** 친구 선택(from)과 내 선택 비교. 내가 아직 투표 안 했으면 null */
export const compareMatch = (
  from: PickLabel,
  mine: string | null,
): 'same' | 'diff' | null => {
  if (mine === null) return null
  return from === mine ? 'same' : 'diff'
}

/** 공유 URL에 `from` 쿼리를 설정 (기존 쿼리 보존). 라벨이 A~D 가 아니거나 URL이 잘못되면 그대로 반환 */
export const withFromParam = (url: string, label: string | null): string => {
  if (!isPickLabel(label)) return url
  try {
    const u = new URL(url)
    u.searchParams.set('from', label)
    return u.toString()
  } catch {
    return url
  }
}
