import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { getAccessToken } from '@valanse/api'
import { fetchPollDetail, type PollDetail } from '@valanse/api/endpoints/poll'
import { voteOption, voteOptionAnonymous } from '@valanse/api/endpoints/votes'
import { getOrCreateAnonId } from '@valanse/api/utils/anonId'
import { AiBadge } from '../components/AiBadge'
import { sharePoll } from '../lib/share'

/** 투표 상세 — 로그인 없이 바로 투표(X-Anon-Id), 토스 로그인 후 claim 으로 합친다 */
export function PollPage() {
  const { id = '' } = useParams()
  const [poll, setPoll] = useState<PollDetail | null>(null)
  const [error, setError] = useState(false)
  const [voting, setVoting] = useState(false)

  const load = useCallback(() => {
    fetchPollDetail(id)
      .then((data) => {
        setPoll(data)
        setError(false)
      })
      .catch(() => setError(true))
  }, [id])

  useEffect(load, [load])

  const vote = async (optionId: number) => {
    if (!poll || voting) return
    setVoting(true)
    try {
      if (getAccessToken()) {
        await voteOption(poll.voteId, optionId)
      } else {
        const anonId = getOrCreateAnonId()
        if (!anonId) return
        await voteOptionAnonymous(poll.voteId, optionId, anonId)
      }
      // 선택지별 비율은 상세 응답에만 있어 다시 받는다
      load()
    } catch {
      setError(true)
    } finally {
      setVoting(false)
    }
  }

  const share = () => {
    if (!poll) return
    sharePoll(poll.voteId, poll.title).catch(() => {
      // 사용자가 공유 시트를 닫은 경우 등 — 조용히 무시
    })
  }

  if (error && !poll) {
    return (
      <p className="py-20 text-center text-sm text-brand-gray-100">
        투표를 불러오지 못했어요
      </p>
    )
  }
  if (!poll) {
    return (
      <p className="py-20 text-center text-sm text-brand-gray-100">
        불러오는 중이에요
      </p>
    )
  }

  const total = poll.totalVoteCount
  const ratio = (count: number) =>
    total > 0 ? Math.round((count / total) * 100) : 0

  const header = (
    <header className="flex flex-col gap-2">
      {poll.isBot && <AiBadge />}
      <h1 className="text-xl font-bold leading-snug">{poll.title}</h1>
      {poll.content && (
        <p className="text-[15px] text-brand-gray-200">{poll.content}</p>
      )}
    </header>
  )

  const options = (
    <div className="flex flex-col gap-3">
      {poll.options.map((option) => {
        const chosen = poll.votedOptionLabel === option.label
        const percent = ratio(option.voteCount)
        return (
          <button
            key={option.optionId}
            type="button"
            disabled={voting}
            onClick={() => vote(option.optionId)}
            className={`relative overflow-hidden rounded-2xl px-4 py-4 text-left ${
              chosen ? 'bg-primary text-primary-foreground' : 'bg-brand-gray-50'
            }`}
          >
            {poll.hasVoted && !chosen && (
              <span
                className="absolute inset-y-0 left-0 bg-brand-violet-75"
                style={{ width: `${percent}%` }}
                aria-hidden
              />
            )}
            <span className="relative flex items-center justify-between gap-3">
              <span className="font-medium">
                {option.label} {option.content}
              </span>
              {poll.hasVoted && <span className="text-sm">{percent}%</span>}
            </span>
          </button>
        )
      })}
    </div>
  )

  const footer = (
    <div className="flex items-center justify-between">
      <p className="text-sm text-primary">{total}명 참여 중</p>
      <button
        type="button"
        onClick={share}
        className="rounded-full bg-brand-violet-50 px-4 py-2 text-sm font-semibold text-primary"
      >
        친구는 뭘 골랐을까? 물어보기
      </button>
    </div>
  )

  return (
    <main className="flex flex-col gap-6 px-5 pb-10 pt-4">
      {header}
      {options}
      {footer}
    </main>
  )
}
