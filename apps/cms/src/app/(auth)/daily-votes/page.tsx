'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { errorMessageOf } from '@/lib/api'
import {
  addDays,
  cancelDailyVote,
  dateLabel,
  fetchAdminDailyVotes,
  todayKst,
} from '@/lib/dailyVotes'
import type { DailyVoteAdminItem } from '@/types/dailyVote'
import { ReserveModal } from '@/components/daily-votes/ReserveModal'

/** 오늘 기준 앞뒤 14일 (서버 조회 한도 62일 이내) */
const RANGE_DAYS = 14

export default function DailyVotesPage() {
  // KST 날짜는 마운트 시점에 한 번만 정한다
  const today = useMemo(() => todayKst(), [])
  const dates = useMemo(
    () =>
      Array.from({ length: RANGE_DAYS * 2 + 1 }, (_, i) =>
        addDays(today, i - RANGE_DAYS),
      ),
    [today],
  )

  const [items, setItems] = useState<DailyVoteAdminItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [modalDate, setModalDate] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setItems(await fetchAdminDailyVotes(dates[0], dates[dates.length - 1]))
    } catch (err) {
      setError(errorMessageOf(err, '목록을 불러오지 못했습니다.'))
    } finally {
      setLoading(false)
    }
  }, [dates])

  useEffect(() => {
    load()
  }, [load])

  const byDate = useMemo(
    () => new Map(items.map((it) => [it.date, it])),
    [items],
  )

  const onCancel = async (date: string) => {
    if (!window.confirm(`${date} 예약을 취소하시겠습니까?\n취소하면 23:30에 자동 선정됩니다.`))
      return
    setError(null)
    try {
      await cancelDailyVote(date)
      load()
    } catch (err) {
      setError(errorMessageOf(err, '취소에 실패했습니다.'))
    }
  }

  /** 상태 문구. warn = 오늘인데 게임이 없음 (홈에 오늘의 밸런스가 안 나감) */
  const statusOf = (
    date: string,
    it: DailyVoteAdminItem | undefined,
  ): { label: string; warn?: boolean } => {
    // 목록을 아직 못 받았으면(로딩·실패) 비어 있다고 단정하지 않는다
    if (!it && (loading || error)) return { label: '' }
    if (date === today) {
      return it ? { label: '노출 중' } : { label: '비어 있음 ⚠', warn: true }
    }
    if (date < today) {
      if (!it) return { label: '비어 있었음' }
      return {
        label: it.settled ? `정산 완료 ${it.aCount ?? 0}:${it.bCount ?? 0}` : '정산 대기',
      }
    }
    return { label: it ? '' : '— 자동 예정 (23:30 선정)' }
  }

  const modalItem = modalDate ? byDate.get(modalDate) : undefined

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-semibold text-gray-900">오늘의 게임</h1>
        <p className="text-sm text-gray-600">
          날짜별 오늘의 밸런스 게임을 예약하거나 변경합니다. 내일 이후만 바꿀 수 있어요.
        </p>
      </header>

      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      )}

      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-xs text-gray-600">
            <tr>
              <th className="px-3 py-2 font-medium">날짜</th>
              <th className="px-3 py-2 font-medium">질문</th>
              <th className="px-3 py-2 font-medium">출처</th>
              <th className="px-3 py-2 font-medium">상태</th>
              <th className="px-3 py-2 font-medium"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {dates.map((date) => {
              const it = byDate.get(date)
              const editable = date > today
              const status = statusOf(date, it)
              return (
                <tr
                  key={date}
                  className={date === today ? 'bg-gray-50' : 'hover:bg-gray-50'}
                >
                  <td className="whitespace-nowrap px-3 py-2 text-gray-900">
                    {dateLabel(date)}
                  </td>
                  <td className="px-3 py-2 text-gray-900">
                    {it ? (
                      <>
                        <span className="mr-1 text-xs text-gray-500">#{it.voteId}</span>
                        {it.question}
                      </>
                    ) : (
                      ''
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {it && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          it.source === 'RESERVED'
                            ? 'bg-gray-900 text-white'
                            : 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {it.source === 'RESERVED' ? '예약' : '자동'}
                      </span>
                    )}
                  </td>
                  <td
                    className={`whitespace-nowrap px-3 py-2 ${
                      status.warn ? 'font-medium text-amber-700' : 'text-gray-600'
                    }`}
                  >
                    {status.label}
                  </td>
                  <td className="px-3 py-2">
                    {editable && (
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setModalDate(date)}
                          className="rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs text-gray-700 hover:bg-gray-50"
                        >
                          {it ? '변경' : '예약하기'}
                        </button>
                        {it && (
                          <button
                            type="button"
                            onClick={() => onCancel(date)}
                            className="rounded-md px-2.5 py-1 text-xs text-red-600 hover:bg-red-50"
                          >
                            취소
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              )
            })}
            {loading && items.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-gray-500">
                  불러오는 중...
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <ReserveModal
        open={modalDate !== null}
        date={modalDate}
        initialVoteId={modalItem?.voteId ?? null}
        onClose={() => setModalDate(null)}
        onSaved={load}
      />
    </div>
  )
}
