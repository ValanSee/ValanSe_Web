'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { PushPromptSheet } from './pushPromptSheet'
import { useAppSelector } from '@/hooks/utils/useAppSelector'
import { toast } from '@/components/ui/toaster'
import { trackEvent } from '@/lib/analytics'
import {
  isPushSupported,
  onNativePush,
  requestPushPermission,
} from '@/lib/push/bridge'
import { acceptDailyPrompt, decideDailyPrompt } from '@/lib/push/promptActions'
import { subscribePushPromptTrigger } from '@/lib/push/promptEvents'
import {
  markCommentPromptShown,
  readCommentPromptShown,
  readDailyPromptState,
  recordDailyPromptLater,
  shouldShowCommentPrompt,
} from '@/lib/push/promptPolicy'
import { readSavedPushToken } from '@/lib/push/registrar'
import { getPushPermission } from '@/lib/push/usePushPermission'
import { getPushSettings, updatePushSettings } from '@/api/push'

type PromptKind = 'daily' | 'comment'

/** 결과 화면을 먼저 보여준 뒤 시트를 올린다 */
const SHOW_DELAY_MS = 1200

const COPY: Record<PromptKind, { title: string; description?: string }> = {
  daily: {
    title: '매일 저녁 8시에 오늘의 밸런스 알려드릴까요?',
    description:
      '출석 기록도 이어갈 수 있어요. 언제든 알림 설정에서 끌 수 있어요.',
  },
  comment: { title: '댓글이 달리면 알려드릴까요?' },
}

/**
 * 알림 권한 안내 시트(매일·댓글)를 루트에 한 번만 둔다.
 * 투표 반영·글/댓글 작성 성공 지점이 `notifyPushPromptTrigger` 로 알리면 정책에 따라 띄운다.
 * 앱(푸시 브리지)이 아니면 아무것도 하지 않는다.
 */
export function PushPromptHost() {
  const isLogined = useAppSelector((s) => s.auth.isLogined)
  const loginedRef = useRef(isLogined)
  loginedRef.current = isLogined
  const [kind, setKind] = useState<PromptKind>('daily')
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const kindRef = useRef<PromptKind | null>(null)
  const pendingOptin = useRef<PromptKind | null>(null)

  const show = useCallback((next: PromptKind) => {
    kindRef.current = next
    setKind(next)
    setOpen(true)
  }, [])

  const close = useCallback(() => {
    kindRef.current = null
    setOpen(false)
  }, [])

  useEffect(() => {
    if (!isPushSupported()) return
    let timer: number | undefined
    const off = subscribePushPromptTrigger((trigger) => {
      if (kindRef.current) return
      window.clearTimeout(timer)
      timer = window.setTimeout(async () => {
        if (kindRef.current) return
        if (trigger === 'vote') {
          const ok = await decideDailyPrompt(
            {
              isSupported: isPushSupported,
              readToken: readSavedPushToken,
              readState: readDailyPromptState,
              getSettings: getPushSettings,
            },
            Date.now(),
          )
          if (ok && !kindRef.current) show('daily')
          return
        }
        // 최신 OS 권한은 앱이 status 이벤트로 알려 준다 (usePushPermission 과 같은 값)
        if (
          shouldShowCommentPrompt(
            loginedRef.current,
            getPushPermission(),
            readCommentPromptShown(),
          )
        ) {
          markCommentPromptShown()
          show('comment')
        }
      }, SHOW_DELAY_MS)
    })
    // 받기 뒤 앱이 알려 주는 권한 결과를 측정한다
    const offStatus = onNativePush((detail) => {
      if (detail.kind !== 'status' || !pendingOptin.current) return
      if (detail.permission === 'denied') {
        trackEvent('push_optin', {
          kind: pendingOptin.current,
          result: 'denied',
        })
      }
      pendingOptin.current = null
    })
    return () => {
      window.clearTimeout(timer)
      off()
      offStatus()
    }
  }, [show])

  const handleLater = () => {
    if (!kindRef.current) return
    trackEvent('push_optin', { kind, result: 'later' })
    if (kind === 'daily') recordDailyPromptLater(Date.now())
    close()
  }

  const handleAccept = async () => {
    if (!kindRef.current || busy) return
    const current = kind
    trackEvent('push_optin', { kind: current, result: 'accept' })
    pendingOptin.current = current
    if (current === 'comment') {
      requestPushPermission()
      close()
      return
    }
    const token = readSavedPushToken()
    if (!token) {
      close()
      return
    }
    setBusy(true)
    const ok = await acceptDailyPrompt(token, {
      updateSettings: updatePushSettings,
      requestPermission: requestPushPermission,
      toast: (message) => toast(message),
    })
    setBusy(false)
    if (ok) close()
    else pendingOptin.current = null
  }

  return (
    <PushPromptSheet
      open={open}
      title={COPY[kind].title}
      description={COPY[kind].description}
      busy={busy}
      onAccept={handleAccept}
      onLater={handleLater}
    />
  )
}
