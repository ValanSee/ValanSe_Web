'use client'

import { useEffect, useRef, useState } from 'react'

const pad = (n: number) => String(n).padStart(2, '0')

/** 남은 ms 를 HH:MM:SS 로 만든다. 시간은 24 를 넘어도 감싸지 않고 최소 2자리로 채운다. */
function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return `${pad(h)}:${pad(m)}:${pad(s)}`
}

/**
 * `endsAt`(오프셋 포함 ISO 문자열)까지 남은 시간을 1초 간격 `HH:MM:SS` 로 돌려준다.
 * 남은 시간은 `Date.parse(endsAt) - Date.now()` 로 계산하므로 기기 시간대와 무관하다.
 * 서버 렌더·첫 클라이언트 렌더·`endsAt` 없음·파싱 실패일 땐 null (hydration 불일치 방지, 호출부가 `--:--:--` 표시).
 * 0 이 되면 `onExpire` 를 `endsAt` 당 한 번만 호출하고 `00:00:00` 을 돌려준다.
 * `onExpire` 는 ref 로 들고 있어 콜백 identity 가 바뀌어도 interval 이 재시작되지 않는다.
 */
export function useCountdown(
  endsAt: string | undefined,
  onExpire?: () => void,
): string | null {
  const [display, setDisplay] = useState<{
    endsAt: string
    text: string
  } | null>(null)
  const onExpireRef = useRef(onExpire)
  // onExpire 를 이미 호출한 endsAt (StrictMode 재마운트에도 endsAt 당 한 번만 호출)
  const firedForRef = useRef<string | undefined>(undefined)

  useEffect(() => {
    onExpireRef.current = onExpire
  }, [onExpire])

  useEffect(() => {
    if (!endsAt) return
    const target = Date.parse(endsAt)
    if (Number.isNaN(target)) return

    let id: ReturnType<typeof setInterval> | undefined

    const tick = () => {
      const remaining = target - Date.now()
      setDisplay({ endsAt, text: formatRemaining(remaining) })
      if (remaining <= 0) {
        if (id !== undefined) clearInterval(id)
        if (firedForRef.current !== endsAt) {
          firedForRef.current = endsAt
          onExpireRef.current?.()
        }
        return true
      }
      return false
    }

    if (!tick()) id = setInterval(tick, 1000)
    return () => {
      if (id !== undefined) clearInterval(id)
    }
  }, [endsAt])

  // endsAt 가 바뀐 직후엔 이전 값이 아니라 null (다음 tick 에서 채워짐)
  return display && display.endsAt === endsAt ? display.text : null
}
