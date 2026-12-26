'use client'

import { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useAppSelector } from '@/hooks/utils/useAppSelector'
import { trackEvent } from '@/lib/analytics'
import {
  isPushSupported,
  onNativePush,
  requestPushStatus,
} from '@/lib/push/bridge'
import {
  handleAuthChange,
  handleLogout,
  handleNativeToken,
  stripPushQuery,
  type RegistrarDeps,
} from '@/lib/push/registrar'
import { setPushPermission } from '@/lib/push/usePushPermission'
import { registerDevice, unlinkDevice } from '@/api/push'
import { getAppVersion } from '@/constants/appVersion'
import { logout } from '@/store/slices/authSlice'
import { pushListener } from '@/store/pushListener'

const getDeps = (): RegistrarDeps => ({
  register: registerDevice,
  unlink: unlinkDevice,
  appVersion: getAppVersion(),
})

const currentPlatform = () =>
  window.__APP_PLATFORM__ === 'ios' ? 'ios' : 'android'

/** 앱 푸시 토큰 등록·해제와 알림 탭 진입 측정. 앱(푸시 브리지)이 아니면 아무것도 하지 않는다 */
export function PushRegistrar() {
  const router = useRouter()
  const isLogined = useAppSelector((s) => s.auth.isLogined)
  const prevLogined = useRef<boolean | null>(null)

  useEffect(() => {
    if (!isPushSupported()) return
    const off = onNativePush((detail) => {
      if (detail.kind === 'status') setPushPermission(detail.permission)
      else handleNativeToken(detail, getDeps())
    })
    requestPushStatus()
    const stop = pushListener.startListening({
      actionCreator: logout,
      effect: () => handleLogout(getDeps()),
    })
    return () => {
      off()
      stop()
    }
  }, [])

  useEffect(() => {
    if (!isPushSupported()) return
    const prev = prevLogined.current
    prevLogined.current = isLogined
    if (prev === null) return
    handleAuthChange(prev, isLogined, currentPlatform(), getDeps())
  }, [isLogined])

  useEffect(() => {
    if (!isPushSupported()) return
    const hit = stripPushQuery(
      window.location.pathname,
      window.location.search,
    )
    if (!hit) return
    trackEvent('push_open', { type: hit.type })
    router.replace(hit.next)
  }, [router])

  return null
}
