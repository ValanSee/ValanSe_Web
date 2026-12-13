'use client'

import { useEffect, useState } from 'react'
import {
  fetchAgeStatistics,
  fetchGenderStatistics,
  fetchMBTIStatistics,
} from '@/api/comment/statisticsApi'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { useGoToLogin } from '@/hooks/utils/useGoToLogin'
import { trackEvent } from '@/lib/analytics'
import { cn } from '@/lib/utils'
import {
  AGE_GROUPS,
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
  /** 비회원이면 true — 통계 API 를 호출하지 않고 블러 자리표시 + 가입 유도를 보여줌 */
  locked?: boolean
  /** 가입(로그인) 후 돌아올 경로 */
  loginHref?: string
}

const DIMENSIONS: { key: StatDimension; label: string }[] = [
  { key: 'gender', label: '성별' },
  { key: 'age', label: '나이대' },
  { key: 'mbti', label: 'MBTI' },
]

/** 로딩 중 자리표시용 그룹 라벨 — 실제 칩과 같은 줄 수·너비를 만들기 위함 */
const PLACEHOLDER_LABELS: Record<StatDimension, readonly string[]> = {
  gender: ['남자', '여자'],
  age: AGE_GROUPS,
  mbti: ['E', 'I', 'T', 'F'],
}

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

function placeholderSegments(
  dim: StatDimension,
  optionCount: number,
): StatSegment[] {
  return PLACEHOLDER_LABELS[dim].map((label) => ({
    key: label,
    label,
    total: 0,
    counts: Array.from({ length: optionCount }, () => 0),
  }))
}

/** 로딩 중엔 글자를 투명하게 하고 회색 블록으로 — 실제와 같은 마크업이라 높이가 같다 */
const PLACEHOLDER_TEXT =
  'animate-pulse rounded bg-brand-gray-50 text-transparent'

function SegmentChips({
  segments,
  activeKey,
  onSelect,
  placeholder = false,
}: {
  segments: StatSegment[]
  activeKey: string | null
  onSelect?: (key: string) => void
  placeholder?: boolean
}) {
  return (
    <div className="flex flex-wrap gap-2" aria-hidden={placeholder}>
      {segments.map((s) => {
        const active = !placeholder && s.key === activeKey
        return (
          <button
            key={s.key}
            type="button"
            aria-pressed={active}
            disabled={placeholder}
            onClick={() => onSelect?.(s.key)}
            className={cn(
              'typo-label-03 inline-flex items-center gap-1 rounded-full border px-3 py-1.5 transition-colors',
              placeholder
                ? 'animate-pulse border-transparent bg-brand-gray-50 text-transparent'
                : active
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-brand-gray-75 bg-card text-brand-gray-200 hover:bg-brand-gray-50',
            )}
          >
            {s.label}
            <span
              className={cn(
                'tabular-nums',
                !placeholder && (active ? 'opacity-80' : 'text-brand-gray-100'),
              )}
            >
              {s.total.toLocaleString()}명
            </span>
          </button>
        )
      })}
    </div>
  )
}

/**
 * 선택한 그룹의 선택지별 가로 막대. 1위(동률 포함)만 primary, 나머지는 회색.
 * 0명 그룹은 막대를 보이지 않게 깔고 안내 문구를 겹쳐서, 그룹을 바꿔도 높이가 같다.
 */
function SegmentBars({
  segment,
  options,
  placeholder = false,
}: {
  segment: StatSegment
  options: StatOption[]
  placeholder?: boolean
}) {
  const empty = !placeholder && segment.total === 0
  const percents = toPercents(segment.counts)
  const top = Math.max(...segment.counts)

  return (
    <div className="relative" aria-hidden={placeholder}>
      <ul className={cn('flex flex-col gap-4', empty && 'invisible')}>
        {options.map((opt, idx) => {
          const count = segment.counts[idx]
          const pct = percents[idx]
          const leads = !placeholder && count === top
          return (
            <li key={opt.label} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <span
                  className={cn(
                    'typo-label-02 flex min-w-0 items-baseline gap-2 text-foreground',
                    placeholder && PLACEHOLDER_TEXT,
                  )}
                >
                  <span
                    className={cn(
                      'typo-heading-06 shrink-0',
                      !placeholder && 'text-primary',
                    )}
                  >
                    {opt.label}
                  </span>
                  <span className="truncate">{opt.content}</span>
                </span>
                <span
                  className={cn(
                    'flex shrink-0 items-baseline gap-1.5',
                    placeholder && PLACEHOLDER_TEXT,
                  )}
                >
                  <span
                    className={cn(
                      'typo-title-03 tabular-nums',
                      !placeholder &&
                        (leads ? 'text-primary' : 'text-brand-gray-200'),
                    )}
                  >
                    {pct}%
                  </span>
                  <span
                    className={cn(
                      'typo-label-03 tabular-nums',
                      !placeholder && 'text-brand-gray-100',
                    )}
                  >
                    {count.toLocaleString()}명
                  </span>
                </span>
              </div>
              <div
                className={cn(
                  'h-2.5 w-full overflow-hidden rounded-full bg-brand-gray-50',
                  placeholder && 'animate-pulse',
                )}
              >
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
      {empty && (
        <p className="typo-body-02 absolute inset-0 flex items-center justify-center rounded-xl bg-brand-gray-50 text-center text-brand-gray-200">
          아직 {segment.label} 투표가 없어요
        </p>
      )}
    </div>
  )
}

export default function VoteChart({
  voteId,
  options,
  showStats,
  setShowStatsAction,
  locked = false,
  loginHref = '/',
}: VoteChartProps) {
  const goToLogin = useGoToLogin()
  const [dimension, setDimension] = useState<StatDimension>('gender')
  // 기준별로 고른 그룹. 없으면 표가 있는 첫 그룹
  const [pickedKeys, setPickedKeys] = useState<
    Partial<Record<StatDimension, string>>
  >({})
  const [loaded, setLoaded] = useState<Partial<Record<StatDimension, Loaded>>>(
    {},
  )
  const [requested, setRequested] = useState(false)

  // 처음 펼칠 때 세 기준을 한꺼번에 받아 둔다 → 탭 전환 시 로딩 화면이 끼지 않음
  useEffect(() => {
    if (locked || !showStats || requested) return
    setRequested(true)
  }, [locked, showStats, requested])

  useEffect(() => {
    if (locked || !requested) return
    let cancelled = false
    for (const { key } of DIMENSIONS) {
      loadDimension(voteId, key, options)
        .then((segments) => {
          if (!cancelled) setLoaded((prev) => ({ ...prev, [key]: segments }))
        })
        .catch(() => {
          if (!cancelled) setLoaded((prev) => ({ ...prev, [key]: 'error' }))
        })
    }
    return () => {
      cancelled = true
    }
  }, [locked, requested, voteId, options])

  const current = loaded[dimension]
  const segments = Array.isArray(current) ? current : null
  const selectedKey = segments
    ? (pickedKeys[dimension] ?? defaultSegmentKey(segments))
    : null
  const selected = segments?.find((s) => s.key === selectedKey) ?? null

  const toggle = (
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
  )

  const tabs = (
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
            onClick={() => setDimension(d.key)}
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
  )

  let body
  if (locked) {
    const placeholders = placeholderSegments(dimension, options.length)
    body = (
      <div className="relative">
        <div
          className="pointer-events-none flex select-none flex-col gap-5 blur-sm"
          aria-hidden
        >
          <SegmentChips segments={placeholders} activeKey={null} placeholder />
          <SegmentBars
            segment={placeholders[0]}
            options={options}
            placeholder
          />
        </div>
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center">
          <p className="typo-label-01 text-foreground">
            누가 뭘 골랐는지 궁금하다면?
          </p>
          <Button
            variant="primary"
            size="m"
            onClick={() => {
              trackEvent('stats_unlock_click', { vote_id: voteId })
              goToLogin(loginHref)
            }}
          >
            가입하고 성별·나이·MBTI 결과 보기
          </Button>
        </div>
      </div>
    )
  } else if (current === 'error') {
    body = (
      <p className="typo-body-02 py-6 text-center text-brand-gray-200">
        통계를 불러오지 못했어요. 잠시 후 다시 열어주세요.
      </p>
    )
  } else if (segments && selected) {
    body = (
      <>
        <SegmentChips
          segments={segments}
          activeKey={selectedKey}
          onSelect={(key) =>
            setPickedKeys((prev) => ({ ...prev, [dimension]: key }))
          }
        />
        <SegmentBars segment={selected} options={options} />
      </>
    )
  } else {
    const placeholders = placeholderSegments(dimension, options.length)
    body = (
      <>
        <SegmentChips segments={placeholders} activeKey={null} placeholder />
        <SegmentBars segment={placeholders[0]} options={options} placeholder />
      </>
    )
  }

  return (
    <div className="mt-4 flex flex-col gap-3">
      {toggle}
      {showStats && (
        <div
          className="flex flex-col gap-5 rounded-2xl bg-card p-5 shadow-[0_0_4px_rgba(0,0,0,0.06)]"
          aria-busy={!locked && current === undefined}
        >
          {tabs}
          {body}
        </div>
      )}
    </div>
  )
}
