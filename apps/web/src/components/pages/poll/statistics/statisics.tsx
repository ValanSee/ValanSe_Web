'use client'

import { useEffect, useState } from 'react'
import {
  fetchAgeStatistics,
  fetchGenderStatistics,
  fetchMBTIStatistics,
} from '@/api/comment/statisticsApi'
import { Icon } from '@/components/ui/icon'
import { cn } from '@/lib/utils'
import {
  ageSegments,
  genderSegment,
  mbtiSegments,
  toPercents,
  type StatDimension,
  type StatOption,
  type StatSegment,
} from './voteStats'

interface VoteChartProps {
  voteId: number | string
  /** 투표 상세의 선택지 (label: A/B/…, content: 선택지 문구). 참조가 바뀌면 재조회되니 memo 로 넘길 것 */
  options: StatOption[]
  showStats: boolean
  setShowStatsAction: (v: boolean) => void
}

const DIMENSIONS: { key: StatDimension; label: string }[] = [
  { key: 'gender', label: '성별' },
  { key: 'age', label: '나이대' },
  { key: 'mbti', label: 'MBTI' },
]

type Loaded = StatSegment[] | 'error'

async function loadDimension(
  voteId: number | string,
  dim: StatDimension,
  options: StatOption[],
): Promise<StatSegment[]> {
  if (dim === 'gender') {
    const [male, female] = await Promise.all([
      fetchGenderStatistics(voteId, 'male'),
      fetchGenderStatistics(voteId, 'female'),
    ])
    return [
      genderSegment('male', male, options),
      genderSegment('female', female, options),
    ]
  }
  if (dim === 'age') {
    return ageSegments(await fetchAgeStatistics(voteId), options)
  }
  const [ie, tf] = await Promise.all([
    fetchMBTIStatistics(voteId, 'ie'),
    fetchMBTIStatistics(voteId, 'tf'),
  ])
  return [...mbtiSegments(ie, options), ...mbtiSegments(tf, options)]
}

/** 표가 있는 첫 그룹 (전부 0 이면 첫 그룹) */
function defaultSegmentKey(segments: StatSegment[]): string | null {
  return (segments.find((s) => s.total > 0) ?? segments[0])?.key ?? null
}

/** 선택한 그룹의 선택지별 가로 막대. 1위(동률 포함)만 primary, 나머지는 회색 */
function SegmentBars({
  segment,
  options,
}: {
  segment: StatSegment
  options: StatOption[]
}) {
  if (segment.total === 0) {
    return (
      <p className="typo-body-02 rounded-xl bg-brand-gray-50 px-4 py-6 text-center text-brand-gray-200">
        아직 {segment.label} 투표가 없어요
      </p>
    )
  }

  const percents = toPercents(segment.counts)
  const top = Math.max(...segment.counts)

  return (
    <ul className="flex flex-col gap-4">
      {options.map((opt, idx) => {
        const count = segment.counts[idx]
        const pct = percents[idx]
        const leads = count === top
        return (
          <li key={opt.label} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="typo-label-02 flex min-w-0 items-baseline gap-2 text-foreground">
                <span className="typo-heading-06 shrink-0 text-primary">
                  {opt.label}
                </span>
                <span className="truncate">{opt.content}</span>
              </span>
              <span className="flex shrink-0 items-baseline gap-1.5">
                <span
                  className={cn(
                    'typo-title-03 tabular-nums',
                    leads ? 'text-primary' : 'text-brand-gray-200',
                  )}
                >
                  {pct}%
                </span>
                <span className="typo-label-03 tabular-nums text-brand-gray-100">
                  {count.toLocaleString()}명
                </span>
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-brand-gray-50">
              <div
                className={cn(
                  'h-full rounded-full transition-[width] duration-500 ease-out',
                  leads ? 'bg-primary' : 'bg-brand-gray-75',
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function BarsSkeleton({ rows }: { rows: number }) {
  return (
    <div className="flex flex-col gap-4" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex flex-col gap-1.5">
          <div className="h-4 w-2/3 animate-pulse rounded bg-brand-gray-50" />
          <div className="h-2.5 w-full animate-pulse rounded-full bg-brand-gray-50" />
        </div>
      ))}
    </div>
  )
}

export default function VoteChart({
  voteId,
  options,
  showStats,
  setShowStatsAction,
}: VoteChartProps) {
  const [dimension, setDimension] = useState<StatDimension>('gender')
  const [segmentKey, setSegmentKey] = useState<string | null>(null)
  const [loaded, setLoaded] = useState<Partial<Record<StatDimension, Loaded>>>(
    {},
  )

  const current = loaded[dimension]

  useEffect(() => {
    if (!showStats || current !== undefined) return
    let cancelled = false
    loadDimension(voteId, dimension, options)
      .then((segments) => {
        if (cancelled) return
        setLoaded((prev) => ({ ...prev, [dimension]: segments }))
        setSegmentKey(defaultSegmentKey(segments))
      })
      .catch(() => {
        if (!cancelled) setLoaded((prev) => ({ ...prev, [dimension]: 'error' }))
      })
    return () => {
      cancelled = true
    }
  }, [voteId, dimension, options, showStats, current])

  const changeDimension = (next: StatDimension) => {
    setDimension(next)
    const cached = loaded[next]
    setSegmentKey(Array.isArray(cached) ? defaultSegmentKey(cached) : null)
  }

  const segments = Array.isArray(current) ? current : null
  const selected = segments?.find((s) => s.key === segmentKey) ?? null

  return (
    <div className="mt-4 flex flex-col gap-3">
      <button
        type="button"
        className="typo-label-01 flex w-full items-center justify-between rounded-2xl border border-brand-gray-75 bg-card px-5 py-4 text-foreground transition-colors hover:bg-brand-gray-50"
        onClick={() => setShowStatsAction(!showStats)}
        aria-expanded={showStats}
      >
        <span>투표 결과 자세히 보기</span>
        <Icon
          icon={showStats ? 'icon-park-outline:up' : 'icon-park-outline:down'}
          width={20}
          aria-hidden
        />
      </button>
      {showStats && (
        <div className="flex flex-col gap-5 rounded-2xl bg-card p-5 shadow-[0_0_4px_rgba(0,0,0,0.06)]">
          <div
            role="tablist"
            aria-label="통계 기준"
            className="grid grid-cols-3 gap-1 rounded-xl bg-brand-gray-50 p-1"
          >
            {DIMENSIONS.map((d) => {
              const active = d.key === dimension
              return (
                <button
                  key={d.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => changeDimension(d.key)}
                  className={cn(
                    'typo-label-02 rounded-lg py-2 transition-colors',
                    active
                      ? 'bg-card text-primary shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                      : 'text-brand-gray-200 hover:text-foreground',
                  )}
                >
                  {d.label}
                </button>
              )
            })}
          </div>

          {current === 'error' && (
            <p className="typo-body-02 py-6 text-center text-brand-gray-200">
              통계를 불러오지 못했어요. 잠시 후 다시 열어주세요.
            </p>
          )}

          {current === undefined && <BarsSkeleton rows={options.length} />}

          {segments && (
            <>
              <div className="flex flex-wrap gap-2">
                {segments.map((s) => {
                  const active = s.key === segmentKey
                  return (
                    <button
                      key={s.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSegmentKey(s.key)}
                      className={cn(
                        'typo-label-03 inline-flex items-center gap-1 rounded-full border px-3 py-1.5 transition-colors',
                        active
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-brand-gray-75 bg-card text-brand-gray-200 hover:bg-brand-gray-50',
                      )}
                    >
                      {s.label}
                      <span
                        className={cn(
                          'tabular-nums',
                          active ? 'opacity-80' : 'text-brand-gray-100',
                        )}
                      >
                        {s.total.toLocaleString()}명
                      </span>
                    </button>
                  )
                })}
              </div>
              {selected && <SegmentBars segment={selected} options={options} />}
            </>
          )}
        </div>
      )}
    </div>
  )
}
