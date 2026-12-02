'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Icon } from '@/components/ui/icon'
import { cn } from '@/lib/utils'
import { Chip } from '@/components/ui/chip'
import {
  fetchTrendingVotes,
  type TrendingVoteItem,
} from '@/api/pages/valanse/trendingVoteApi'
import { useReportedContent } from '@/hooks/utils/useReportedContent'

/** 조회 기간(일) — hotissue/trending 통합 API의 days 파라미터 */
const TRENDING_DAYS = 7

/**
 * 밸런스 게임 리스트 상단 HOT(인기 급상승) 드롭다운. Figma 노드 6651:12395 참조.
 * 접힘: 1위 제목만 노출 · 펼침: 1~5위 랭킹(각 항목 클릭 시 상세로 이동).
 */
interface Props {
  /** 서버에서 받은 랭킹. undefined 면(서버 조회 실패) 클라이언트에서 다시 조회 */
  initialVotes?: TrendingVoteItem[]
}

export default function HotTrendingBar({ initialVotes }: Props) {
  // null = 아직 받는 중
  const [votes, setVotes] = useState<TrendingVoteItem[] | null>(
    initialVotes ?? null,
  )
  const [open, setOpen] = useState(false)
  const { isReported } = useReportedContent()

  useEffect(() => {
    if (initialVotes !== undefined) return
    fetchTrendingVotes(TRENDING_DAYS)
      .then((res) => setVotes(res?.votes ?? []))
      .catch(() => setVotes([]))
  }, [initialVotes])

  // 받는 동안 같은 높이 자리를 잡아 두어, 도착했을 때 아래 목록이 밀리지 않게 한다
  if (votes === null) return <HotTrendingBarPlaceholder />

  // 내가 신고한 투표는 관리자 처리 전까지 랭킹에서도 감춘다
  const visibleVotes = votes.filter((v) => !isReported('VOTE', v.voteId))

  if (visibleVotes.length === 0) return null

  const [top] = visibleVotes

  return (
    <div className="border-b-8 border-brand-gray-50 bg-card px-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 py-3 text-left"
      >
        <Chip size="s" status="primary" className="shrink-0">
          HOT
        </Chip>
        <span className="typo-title-04 min-w-0 flex-1 truncate text-foreground">
          {top.title}
        </span>
        <Icon
          icon="mingcute:down-line"
          width={24}
          className={cn(
            'shrink-0 text-brand-gray-100 transition-transform',
            open && 'rotate-180',
          )}
          aria-hidden
        />
      </button>

      {open && (
        <ul className="flex flex-col pb-2 duration-200 animate-in fade-in slide-in-from-top-1">
          {visibleVotes.map((vote, index) => (
            <li key={vote.voteId}>
              <Link
                href={`/poll/${vote.voteId}`}
                className="flex items-center gap-3 rounded-lg px-1 py-2.5 hover:bg-brand-gray-50"
              >
                <span className="typo-label-01 w-5 shrink-0 text-center text-primary">
                  {index + 1}
                </span>
                <span className="typo-body-b-01 min-w-0 flex-1 truncate text-foreground">
                  {vote.title}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** 접힌 HOT 바와 같은 높이의 로딩 자리. 높이를 정하는 칩은 실제와 같은 것을 써서 맞춘다 */
export function HotTrendingBarPlaceholder() {
  return (
    <div className="border-b-8 border-brand-gray-50 bg-card px-4" aria-hidden>
      <div className="flex items-center gap-2 py-3">
        <Chip size="s" status="primary" className="shrink-0">
          HOT
        </Chip>
        <div className="h-5 min-w-0 flex-1 animate-pulse rounded-lg bg-brand-gray-50" />
        <div className="size-6 shrink-0" />
      </div>
    </div>
  )
}
