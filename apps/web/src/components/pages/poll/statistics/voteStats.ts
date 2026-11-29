import type {
  AgeStatisticsResponse,
  GenderStatisticsResponse,
  MBTIStatisticsResponse,
} from '@/api/comment/statisticsApi'

/** 차트에 쓰는 선택지 — 투표 상세의 options 에서 받는다 */
export interface StatOption {
  label: string
  content: string
}

/** 한 그룹(남자 · 20대 · E 등)의 선택지별 표 수. counts 는 options 순서 */
export interface StatSegment {
  key: string
  label: string
  total: number
  counts: number[]
}

export type StatDimension = 'gender' | 'age' | 'mbti'

/**
 * 표 수를 정수 퍼센트로. 최대 잔여법으로 합이 항상 100 이 되게 맞춘다.
 * 합계 0 이면 전부 0.
 */
export function toPercents(counts: number[]): number[] {
  const total = counts.reduce((sum, c) => sum + c, 0)
  if (total === 0) return counts.map(() => 0)
  const raw = counts.map((c) => (c / total) * 100)
  const floored = raw.map(Math.floor)
  let rest = 100 - floored.reduce((sum, p) => sum + p, 0)
  const byRemainder = raw
    .map((r, i) => ({ i, rem: r - floored[i] }))
    .sort((a, b) => b.rem - a.rem)
  for (const { i } of byRemainder) {
    if (rest <= 0) break
    floored[i] += 1
    rest -= 1
  }
  return floored
}

function segment(key: string, label: string, counts: number[]): StatSegment {
  return {
    key,
    label,
    total: counts.reduce((sum, c) => sum + c, 0),
    counts,
  }
}

export function genderSegment(
  key: 'male' | 'female',
  res: GenderStatisticsResponse,
  options: StatOption[],
): StatSegment {
  const counts = options.map(
    (opt) =>
      res.options.find((o) => o.label === opt.label)?.voteCount ??
      res.options.find((o) => o.content === opt.content)?.voteCount ??
      0,
  )
  return segment(key, key === 'male' ? '남자' : '여자', counts)
}

export const AGE_GROUPS = ['10대', '20대', '30대', '40대 이상'] as const

/** 응답은 "선택지 → 나이대" 구조라 "나이대 → 선택지" 로 뒤집는다 */
export function ageSegments(
  res: AgeStatisticsResponse,
  options: StatOption[],
): StatSegment[] {
  return AGE_GROUPS.map((age) =>
    segment(
      age,
      age,
      options.map(
        (opt) => res.ageRatios[opt.label]?.ageGroups[age]?.voteCount ?? 0,
      ),
    ),
  )
}

export function mbtiSegments(
  res: MBTIStatisticsResponse,
  options: StatOption[],
): StatSegment[] {
  return Object.entries(res.mbti_ratios).map(([trait, items]) =>
    segment(
      trait,
      trait,
      options.map(
        (opt) => items.find((i) => i.content === opt.content)?.vote_count ?? 0,
      ),
    ),
  )
}
