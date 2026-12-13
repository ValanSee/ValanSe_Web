import {
  compareMatch,
  objectParticle,
  type PickLabel,
} from '@/utils/shareCompare'

interface FriendCompareProps {
  /** 공유 링크의 `from` (유효한 값만). null 이면 아무것도 그리지 않음 */
  from: PickLabel | null
  /** 내가 투표한 선택지 라벨. 미투표면 null */
  myLabel: string | null
  hasVoted: boolean
  options: { label: string; content: string }[]
}

/** 공유 링크로 들어온 사람에게 투표 전 안내, 투표 후 친구 선택과의 비교를 보여준다 */
export default function FriendCompare({
  from,
  myLabel,
  hasVoted,
  options,
}: FriendCompareProps) {
  if (!from) return null

  if (!hasVoted) {
    return (
      <p className="typo-label-01 mb-4 rounded-2xl bg-brand-gray-50 px-4 py-3 text-center text-brand-gray-200">
        친구가 이 질문에 답했어요. 골라 보면 친구 선택을 알려 드려요
      </p>
    )
  }

  const match = compareMatch(from, myLabel)
  const friend = options.find((o) => o.label === from)
  if (!match || !friend) return null

  const content = friend.content.trim()
  const particle = objectParticle(content)
  const same = match === 'same'

  return (
    <div className="mt-4 rounded-2xl bg-brand-gray-50 px-4 py-3 text-center">
      <p className="typo-label-01 text-primary">
        {same ? '친구와 같은 선택이에요' : '친구와 다른 선택이에요'}
      </p>
      <p className="typo-label-02 mt-1 text-brand-gray-200">
        {same ? '친구도' : '친구는'} {from} {content}
        {particle} 골랐어요
      </p>
    </div>
  )
}
