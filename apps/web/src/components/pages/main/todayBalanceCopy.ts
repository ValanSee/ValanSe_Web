import type {
  DailyVoteStreak,
  DailyVoteStreakReward,
  DailyVoteSummary,
  DailyVoteToday,
} from '@/types/dailyVote'

/** 보상 칩 상태 — 비로그인 / 로그인·미참여 / 방금 포인트 받음 / 오늘 이미 참여 */
export type TodayRewardState =
  | 'guest'
  | 'notParticipated'
  | 'justRewarded'
  | 'participated'

/** 두 표를 반올림 퍼센트로. 합이 항상 100 이 되게 B 는 100 - A. 합계 0 이면 0 : 0 */
export function percent(a: number, b: number): [number, number] {
  const total = a + b
  if (total === 0) return [0, 0]
  const aPct = Math.round((a / total) * 100)
  return [aPct, 100 - aPct]
}

/** 마지막 글자 받침 유무로 주격 조사(이/가)를 고른다. 한글이 아니면 '가' */
export function subjectParticle(word: string): '이' | '가' {
  const code = word.charCodeAt(word.length - 1)
  if (code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 !== 0) {
    return '이'
  }
  return '가'
}

/** label 기준으로 A/B 선택지를 찾는다 (없으면 순서대로) */
function optionsOf(t: DailyVoteToday) {
  const a = t.options.find((o) => o.label === 'A') ?? t.options[0]
  const b = t.options.find((o) => o.label === 'B') ?? t.options[1]
  return { a, b }
}

/** 투표 전 메시지 — 오늘 표 기준 */
export function beforeVoteMessage(t: DailyVoteToday): string {
  const { todayACount: aCount, todayBCount: bCount } = t
  if (aCount + bCount === 0) {
    return '아직 아무도 안 골랐어요. 첫 표의 주인공이 되어보세요'
  }
  const [aPct, bPct] = percent(aCount, bCount)
  if (Math.abs(aPct - bPct) <= 10) {
    return `지금 ${aPct} : ${bPct} 초박빙! 당신의 한 표로 뒤집혀요`
  }
  const { a, b } = optionsOf(t)
  const leader = aPct > bPct ? a : b
  const leaderPct = Math.max(aPct, bPct)
  const name = leader?.content ?? ''
  return `지금 ${name}${subjectParticle(name)} ${leaderPct}%로 앞서는 중! 뒤집을 수 있을까요?`
}

/** 투표 후 메시지 — 내 선택지가 앞서는지/밀리는지/동률인지 (오늘 표 기준) */
export function afterVoteMessage(t: DailyVoteToday, myOptionId: number): string {
  const { a, b } = optionsOf(t)
  const { todayACount: aCount, todayBCount: bCount } = t
  if (aCount === bCount) return '지금 완벽한 동률! 자정에 최종 결과 공개'
  const mineIsA = a?.id === myOptionId
  const mine = mineIsA ? a : b
  const myCount = mineIsA ? aCount : bCount
  const otherCount = mineIsA ? bCount : aCount
  const name = mine?.content ?? ''
  return myCount > otherCount
    ? `${name}파가 앞서고 있어요! 자정에 최종 결과 공개`
    : `${name}파가 밀리고 있어요! 자정 전에 친구를 불러보세요`
}

/** 보상 칩 문구 */
export function rewardChip(state: TodayRewardState): string {
  switch (state) {
    case 'guest':
      return '로그인하고 투표하면 +3P'
    case 'notParticipated':
      return '투표하면 +3P'
    case 'justRewarded':
      return '+3P 받았어요 · MBTI별 결과 보기 ›'
    case 'participated':
      return '오늘 참여 완료 · MBTI별 결과 보기 ›'
  }
}

/** 어제 결과 줄 — 정산 전(winner null/NONE)이면 null. 승리 선택지 뒤에는 '파'를 바로 붙인다 */
export function yesterdayResultLine(s: DailyVoteSummary): string | null {
  if (s.winner === null || s.winner === 'NONE') return null
  const [aPct, bPct] = percent(s.aCount ?? 0, s.bCount ?? 0)
  const head = `${s.optionA} ${aPct} : ${bPct} ${s.optionB}`
  if (s.winner === 'TIE') return `${head} · 무승부!`
  const winnerName = s.winner === 'A' ? s.optionA : s.optionB
  return `${head} · ${winnerName}파 승리!`
}

/** 어제 내 결과 줄 — 보너스 5=승리, 10=TIE, 0=패배, 그 외(없음)는 null */
export function yesterdayMyLine(s: DailyVoteSummary): string | null {
  switch (s.myBonusPoint) {
    case 5:
      return '이긴 편이라 +5P 받았어요'
    case 10:
      return '완벽한 밸런스! 전원 +10P'
    case 0:
      return '아쉽! 오늘 다시 도전'
    default:
      return null
  }
}

/** 연속 참여 줄 — 0일이면 null(숨김), 다음 보상이 없으면 `N일 연속`만 */
export function streakLine(s: DailyVoteStreak): string | null {
  if (s.current <= 0) return null
  if (!s.next) return `${s.current}일 연속`
  return `${s.current}일 연속 · 다음 보상까지 ${s.next.day - s.current}일`
}

/** 달성 칩 문구 — 포인트 0(자격 없음)이면 null. 칭호는 있을 때만 붙인다 */
export function streakAchievementChip(
  current: number,
  r: DailyVoteStreakReward,
): string | null {
  if (r.point <= 0) return null
  const head = `${current}일 연속 달성 +${r.point}P`
  return r.titleName ? `${head} · 칭호 「${r.titleName}」 획득` : head
}
