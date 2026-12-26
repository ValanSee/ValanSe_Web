import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { fetchDailyToday } from '@valanse/api/endpoints/dailyVote'
import {
  fetchTrendingVotes,
  type TrendingVoteItem,
} from '@valanse/api/endpoints/pages/valanse/trendingVoteApi'
import type { DailyVoteToday } from '@valanse/api/types/dailyVote'
import { AiBadge } from '../components/AiBadge'

type LoadState = 'loading' | 'ready' | 'error'

export function HomePage() {
  const [daily, setDaily] = useState<DailyVoteToday | null>(null)
  const [trending, setTrending] = useState<TrendingVoteItem[]>([])
  const [state, setState] = useState<LoadState>('loading')

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchDailyToday(), fetchTrendingVotes(7)])
      .then(([today, trend]) => {
        if (cancelled) return
        setDaily(today)
        setTrending(trend?.votes ?? [])
        setState('ready')
      })
      .catch(() => {
        if (!cancelled) setState('error')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const dailySection = daily && (
    <Link
      to={`/poll/${daily.voteId}`}
      className="block rounded-3xl bg-brand-violet-50 p-5"
    >
      <p className="text-xs font-semibold text-primary">오늘의 밸런스</p>
      <h2 className="mt-2 text-lg font-bold leading-snug">{daily.question}</h2>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {daily.options.map((option) => (
          <span
            key={option.id}
            className="rounded-2xl bg-white px-3 py-4 text-center text-sm font-medium"
          >
            {option.content}
          </span>
        ))}
      </div>
    </Link>
  )

  const trendingSection = trending.length > 0 && (
    <section className="flex flex-col gap-3">
      <h2 className="text-base font-bold">뜨고 있는 밸런스</h2>
      {trending.map((vote) => (
        <Link
          key={vote.voteId}
          to={`/poll/${vote.voteId}`}
          className="flex flex-col gap-2 rounded-2xl border border-brand-gray-50 p-4"
        >
          {vote.isBot && <AiBadge />}
          <p className="font-semibold">{vote.title}</p>
          <p className="text-sm text-brand-gray-100">
            {vote.options.map((o) => o.content).join(' vs ')}
          </p>
          <p className="text-xs text-primary">
            {vote.totalParticipants}명 참여 중
          </p>
        </Link>
      ))}
    </section>
  )

  const status =
    state === 'loading' ? (
      <p className="py-20 text-center text-sm text-brand-gray-100">
        불러오는 중이에요
      </p>
    ) : state === 'error' ? (
      <p className="py-20 text-center text-sm text-brand-gray-100">
        잠시 후 다시 시도해 주세요
      </p>
    ) : null

  return (
    <main className="flex flex-col gap-6 px-5 pb-10 pt-4">
      {status}
      {dailySection}
      {trendingSection}
    </main>
  )
}
