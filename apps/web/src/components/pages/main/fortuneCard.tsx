'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Icon } from '@/components/ui/icon'
import { useGoToLogin } from '@/hooks/utils/useGoToLogin'
import { cn } from '@/lib/utils'
import type { DailyVoteToday } from '@/types/dailyVote'
import { kstTodayString } from '@/components/pages/today/todayDate'
import { isMbti, pickFortune, pickLuckyLabel } from './fortuneCopy'

/** 오늘 펼쳤는지 기억하는 localStorage 키 (값 = KST yyyy-MM-dd) */
const OPENED_KEY = 'fortuneOpened'
/** 오늘의 밸런스 카드 스크롤 앵커 (todayBalanceCard 의 id) */
const TODAY_BALANCE_ID = 'today-balance'

interface Props {
  /** 프로필 MBTI. 없거나 16유형이 아니면 설정 유도 */
  mbti?: string | null
  /** 프로필 응답을 받았는지. 받기 전엔 MBTI 를 알 수 없으니 설정 유도 대신 자리만 둔다 */
  profileLoaded: boolean
  isLoggedIn: boolean
  /** 오늘의 밸런스. 없으면 행운 선택 줄을 숨긴다 */
  daily: DailyVoteToday | null
}

const shell = 'rounded-2xl bg-brand-gray-50 px-4 py-3'

const rowClassName =
  'typo-body-c-02 flex w-full items-center justify-between gap-2 text-left text-foreground'

/** 홈 오늘의 밸런스 아래 MBTI 오늘의 운세 카드. 마운트 후에만 그린다(SSR·첫 렌더는 같은 높이의 자리만) */
export default function FortuneCard({
  mbti,
  profileLoaded,
  isLoggedIn,
  daily,
}: Props) {
  const [mounted, setMounted] = useState(false)
  const [today, setToday] = useState('')
  const [opened, setOpened] = useState(false)
  const goToLogin = useGoToLogin()

  // 날짜·저장소는 마운트 후에만 읽는다 (hydration 불일치 방지)
  useEffect(() => {
    const date = kstTodayString()
    setToday(date)
    try {
      setOpened(localStorage.getItem(OPENED_KEY) === date)
    } catch {
      // 저장소를 못 읽으면 접힌 채로 둔다
    }
    setMounted(true)
  }, [])

  const toggle = () => {
    const next = !opened
    setOpened(next)
    if (!next) return
    try {
      localStorage.setItem(OPENED_KEY, today)
    } catch {
      // 저장 실패해도 이번 화면에서는 펼친다
    }
  }

  const scrollToToday = () => {
    document
      .getElementById(TODAY_BALANCE_ID)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const rightIcon = (
    <Icon
      icon="icon-park-outline:right"
      width={16}
      className="shrink-0 text-brand-gray-200"
      aria-hidden
    />
  )

  // 마운트 전·프로필 응답 전엔 접힌 카드와 같은 높이의 빈 자리 (레이아웃 이동 방지)
  if (!mounted || (isLoggedIn && !profileLoaded)) {
    return (
      <div className={shell} aria-hidden>
        <div className={rowClassName}>
          <span className="typo-label-01">&nbsp;</span>
          <span className="h-4 w-4" />
        </div>
      </div>
    )
  }

  if (!isLoggedIn) {
    return (
      <div className={shell}>
        <button
          type="button"
          onClick={() => goToLogin('/')}
          className={rowClassName}
        >
          로그인하면 내 MBTI 운세를 볼 수 있어요
          {rightIcon}
        </button>
      </div>
    )
  }

  if (!isMbti(mbti)) {
    return (
      <div className={shell}>
        <Link href="/my/edit" className={rowClassName}>
          MBTI를 설정하면 운세를 볼 수 있어요
          {rightIcon}
        </Link>
      </div>
    )
  }

  const luckyLabel = pickLuckyLabel(mbti, today)
  const luckyOption = daily?.options.find((o) => o.label === luckyLabel)

  return (
    <div className={shell}>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={opened}
        className={rowClassName}
      >
        <span className="typo-label-01">{mbti} 오늘의 운세 보기</span>
        <Icon
          icon="icon-park-outline:right"
          width={16}
          className={cn(
            'shrink-0 text-brand-gray-200 transition-transform',
            opened && 'rotate-90',
          )}
          aria-hidden
        />
      </button>
      {opened && (
        <div className="mt-2 flex flex-col gap-2">
          <p className="typo-body-c-02 text-foreground">
            {pickFortune(mbti, today)}
          </p>
          {luckyOption && (
            <button
              type="button"
              onClick={scrollToToday}
              className="typo-label-01 flex items-center gap-0.5 self-start text-primary"
            >
              오늘의 행운 선택: {luckyOption.content}
              <Icon icon="icon-park-outline:right" width={16} aria-hidden />
            </button>
          )}
        </div>
      )}
    </div>
  )
}
