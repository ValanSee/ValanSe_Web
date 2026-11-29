'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { errorMessageOf } from '@/lib/api'
import { fetchVotePreview, reserveDailyVote } from '@/lib/dailyVotes'
import type { VotePreview } from '@/types/dailyVote'

type Props = {
  open: boolean
  /** 예약할 날짜 (yyyy-MM-dd) */
  date: string | null
  /** 이미 예약된 게임 id — 변경일 때 초기값 */
  initialVoteId: number | null
  onClose: () => void
  onSaved: () => void
}

export function ReserveModal({
  open,
  date,
  initialVoteId,
  onClose,
  onSaved,
}: Props) {
  const [idInput, setIdInput] = useState('')
  const [preview, setPreview] = useState<VotePreview | null>(null)
  const [looking, setLooking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setIdInput(initialVoteId ? String(initialVoteId) : '')
    setPreview(null)
    setError(null)
  }, [open, initialVoteId])

  if (!open || !date) return null

  const onLookup = async () => {
    const id = Number(idInput)
    if (!Number.isInteger(id) || id <= 0) {
      setError('게임 id를 숫자로 입력해 주세요.')
      return
    }
    setLooking(true)
    setError(null)
    setPreview(null)
    try {
      setPreview(await fetchVotePreview(id))
    } catch (err) {
      setError(errorMessageOf(err, '게임을 불러오지 못했습니다.'))
    } finally {
      setLooking(false)
    }
  }

  const twoOptions = preview?.options.length === 2

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!preview || !twoOptions) return
    setBusy(true)
    setError(null)
    try {
      await reserveDailyVote(date, preview.voteId)
      onSaved()
      onClose()
    } catch (err) {
      setError(errorMessageOf(err, '예약에 실패했습니다.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden />
      <form
        onSubmit={onSubmit}
        className="relative w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-xl"
      >
        <header className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">
            {date} 게임 예약
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <label className="block space-y-1">
          <span className="block text-xs font-medium text-gray-700">게임 id</span>
          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              value={idInput}
              onChange={(e) => {
                setIdInput(e.target.value)
                setPreview(null)
              }}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none transition focus:border-gray-900 focus:ring-1 focus:ring-gray-900"
              placeholder="123"
            />
            <button
              type="button"
              onClick={onLookup}
              disabled={looking || !idInput}
              className="shrink-0 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              {looking ? '조회 중...' : '미리보기'}
            </button>
          </div>
        </label>

        {preview && (
          <div className="space-y-1 rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-sm">
            <p className="font-medium text-gray-900">{preview.title}</p>
            <p className="text-gray-600">선택지 {preview.options.length}개</p>
            {!twoOptions && (
              <p className="text-red-700">선택지가 2개인 게임만 예약할 수 있어요</p>
            )}
          </div>
        )}

        {error && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            취소
          </button>
          <button
            type="submit"
            disabled={busy || !preview || !twoOptions}
            className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
          >
            {busy ? '저장 중...' : '저장'}
          </button>
        </div>
      </form>
    </div>
  )
}
