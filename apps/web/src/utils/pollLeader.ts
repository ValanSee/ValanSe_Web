/**
 * 투표 결과 요약 공통 기준.
 * 표본이 너무 작으면 "1명 참여 · 100%" 처럼 의미 없는 수치가 되므로 이 수 미만이면 요약하지 않는다.
 * (메타·JSON-LD 결과 요약과 화면의 '가장 많이 고른 답' 문구가 같은 기준을 쓴다)
 */
export const MIN_VOTES_FOR_SUMMARY = 5

export type PollLeader =
  | { type: 'leader'; content: string }
  | { type: 'tie' }
  | null

/** 최다 득표 선택지. 1위가 여럿이면 tie, 표본이 작으면 null */
export function getPollLeader(
  options: { content: string; voteCount: number }[],
  totalVoteCount: number,
): PollLeader {
  if (totalVoteCount < MIN_VOTES_FOR_SUMMARY || options.length === 0) {
    return null
  }
  const max = Math.max(...options.map((o) => o.voteCount))
  const top = options.filter((o) => o.voteCount === max)
  return top.length === 1
    ? { type: 'leader', content: top[0].content }
    : { type: 'tie' }
}
