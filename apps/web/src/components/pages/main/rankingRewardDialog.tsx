'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { fetchLastWeekWinners } from '@/api/ranking'
import RankBadge from '@/components/pages/ranking/rankBadge'
import {
  formatPoints,
  rewardBodyLine,
} from '@/components/pages/ranking/rankingCopy'
import type { LastWeekMe } from '@/types/ranking'

/** 이미 축하 팝업을 본 주 — 값은 지난주 weekStart (yyyy-MM-dd) */
const SEEN_KEY = 'rankingRewardSeen'
/** 출석 시트가 먼저 떴다가 닫힌 뒤 팝업이 올라오기까지(ms) */
const AFTER_SHEET_DELAY_MS = 400
/** 시트가 없을 때 홈 진입 후 팝업이 올라오기까지(ms, 출석 시트와 같음) */
const OPEN_DELAY_MS = 800
/** 칭호를 장착하는 마이 칭호 페이지 */
const TITLES_HREF = '/my/titles'

function hasSeen(weekStart: string): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === weekStart
  } catch {
    return false
  }
}

function markSeen(weekStart: string): void {
  try {
    localStorage.setItem(SEEN_KEY, weekStart)
  } catch {
    // 저장 못 하면 다음 방문에 다시 뜰 수 있을 뿐
  }
}

interface ViewProps {
  open: boolean
  me: LastWeekMe
  /** X·바깥 탭·닫기 공통 */
  onClose: () => void
  /** 칭호 장착하러 가기를 눌렀을 때 (이동은 링크가 한다) */
  onEquip: () => void
}

/** 입상 축하 시트 화면(상태 없음) — 스토리에서 직접 그린다 */
export function RankingRewardDialogView({
  open,
  me,
  onClose,
  onEquip,
}: ViewProps) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="bottom"
        className="mx-auto max-w-xl rounded-t-[20px] bg-card px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-6 motion-reduce:animate-none motion-reduce:duration-0 lg:bottom-1/2 lg:translate-y-1/2 lg:rounded-[20px] lg:border"
      >
        <SheetHeader className="text-left">
          <SheetTitle className="inline-flex items-center gap-2">
            <RankBadge rank={me.rank} />
            지난주 {me.rank}위!
          </SheetTitle>
          <SheetDescription>{rewardBodyLine(me)}</SheetDescription>
        </SheetHeader>

        <p className="typo-body-c-02 mt-3 text-brand-gray-100">
          지난주 {formatPoints(me.points)}P를 모았어요
        </p>

        <div className="mt-4 flex flex-col gap-2">
          <Link
            href={TITLES_HREF}
            onClick={onEquip}
            className="typo-title-03 flex w-full items-center justify-center rounded-xl bg-primary py-3.5 text-primary-foreground transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:opacity-80"
          >
            칭호 장착하러 가기
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="typo-body-c-02 py-2 text-brand-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            닫기
          </button>
        </div>
      </SheetContent>
    </Sheet>
  )
}

interface Props {
  isLoggedIn: boolean
  /**
   * 열어도 되는지. 출석 시트가 뜰 예정이면 시트가 닫힌 뒤에야 true,
   * 뜨지 않을 거면 바로 true (홈이 정한다)
   */
  allowed: boolean
  /** 출석 시트 뒤에 뜨는 경우 true → 더 짧은 지연 */
  afterSheet: boolean
}

/**
 * 홈 지난주 입상 축하 팝업.
 * 로그인 후 마운트 뒤 `/rankings/weekly/last` 를 한 번 조회하고, 내가 입상(me 있음)했고
 * 이 주 팝업을 아직 안 봤으면 allowed 가 된 뒤 열린다. 닫거나 CTA 를 누르면 본 것으로 기록한다.
 */
export default function RankingRewardDialog({
  isLoggedIn,
  allowed,
  afterSheet,
}: Props) {
  const [reward, setReward] = useState<{
    weekStart: string
    me: LastWeekMe
  } | null>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!isLoggedIn) return
    let cancelled = false
    fetchLastWeekWinners()
      .then((res) => {
        if (cancelled || !res.me || hasSeen(res.weekStart)) return
        setReward({ weekStart: res.weekStart, me: res.me })
      })
      .catch((e) => {
        // 팝업은 부가 기능이라 실패해도 홈을 방해하지 않는다
        console.error('지난주 입상 조회 실패', e)
      })
    return () => {
      cancelled = true
    }
  }, [isLoggedIn])

  const ready = reward !== null && allowed
  useEffect(() => {
    if (!ready) return
    const timer = window.setTimeout(
      () => setOpen(true),
      afterSheet ? AFTER_SHEET_DELAY_MS : OPEN_DELAY_MS,
    )
    return () => window.clearTimeout(timer)
  }, [ready, afterSheet])

  if (!reward) return null

  const close = () => {
    markSeen(reward.weekStart)
    setOpen(false)
  }

  return (
    <RankingRewardDialogView
      open={open}
      me={reward.me}
      onClose={close}
      onEquip={close}
    />
  )
}
