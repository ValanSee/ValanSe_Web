'use client'

import { useCallback, useEffect, useState } from 'react'
import Header from '@/components/_shared/header'
import { Switch } from '@/components/ui/switch'
import { toast } from '@/components/ui/toaster'
import { useAppSelector } from '@/hooks/utils/useAppSelector'
import { getAccessToken } from '@/utils/tokenUtils'
import { getPushSettings, updatePushSettings } from '@/api/push'
import type { PushSettings } from '@/api/push'
import {
  isPushSupported,
  onNativePush,
  requestPushPermission,
  requestPushStatus,
} from '@/lib/push/bridge'
import { readSavedPushToken } from '@/lib/push/registrar'
import {
  buildNotificationSettingsView,
  PERMISSION_NOTICE,
  toggleNotificationSetting,
  type NotificationSettingsView,
  type SettingKey,
} from '@/lib/push/settingsModel'
import { usePushPermission } from '@/lib/push/usePushPermission'
import { DESKTOP_PAGE_COLUMN } from '@/constants/layout'
import { cn } from '@/lib/utils'

const TITLE = '알림 설정'

interface ViewProps {
  view: NotificationSettingsView
  onToggle: (key: SettingKey, next: boolean) => void
  /** 저장 중인 항목 (스위치 잠금) */
  busyKey?: SettingKey | null
}

/** 알림 설정 본문 (데이터 없이 그리기만 — 스토리에서도 쓴다) */
export function NotificationSettingsView({
  view,
  onToggle,
  busyKey = null,
}: ViewProps) {
  return (
    <div
      className={cn('flex min-h-screen flex-col bg-card', DESKTOP_PAGE_COLUMN)}
    >
      <Header title={TITLE} showBackButton />
      {view.kind === 'unsupported' && (
        <p className="typo-body-b-01 px-5 py-6 text-brand-gray-200">
          알림 설정은 발란세 앱에서 할 수 있어요
        </p>
      )}
      {view.kind === 'waiting-token' && (
        <p className="typo-body-b-01 px-5 py-6 text-brand-gray-200">
          알림 정보를 준비하고 있어요. 잠시 후 다시 시도해 주세요
        </p>
      )}
      {view.kind === 'loading' && (
        <p className="typo-body-b-01 px-5 py-6 text-brand-gray-200">
          불러오는 중이에요
        </p>
      )}
      {view.kind === 'ready' && (
        <>
          {view.showPermissionNotice && (
            <p
              role="status"
              className="typo-body-b-01 mx-5 mt-2 rounded-xl bg-brand-gray-50 px-4 py-3 text-foreground"
            >
              {PERMISSION_NOTICE}
            </p>
          )}
          <ul className="flex flex-col px-5 py-2">
            {view.toggles.map((t) => (
              <li
                key={t.key}
                className="flex items-center justify-between gap-4 py-4"
              >
                <span className="typo-label-02 text-foreground">{t.label}</span>
                <Switch
                  label={t.label}
                  checked={t.checked}
                  disabled={busyKey === t.key}
                  onCheckedChange={(next) => onToggle(t.key, next)}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

/** 알림 설정 컨테이너: 앱 여부·토큰·설정 조회와 토글 저장을 맡는다 */
export default function NotificationSettings() {
  const isLogined = useAppSelector((s) => s.auth.isLogined)
  const permission = usePushPermission()
  // SSR·첫 렌더와 맞추려고 마운트 후에 앱 여부·토큰·로그인 여부를 확인한다
  const [mounted, setMounted] = useState(false)
  const [isApp, setIsApp] = useState(false)
  const [token, setToken] = useState<string | null>(null)
  const [isMember, setIsMember] = useState(false)
  const [settings, setSettings] = useState<PushSettings | null>(null)
  const [busyKey, setBusyKey] = useState<SettingKey | null>(null)

  useEffect(() => {
    const supported = isPushSupported()
    setIsApp(supported)
    setToken(readSavedPushToken())
    setIsMember(!!getAccessToken())
    setMounted(true)
    if (!supported) return
    requestPushStatus()
    // 토큰이 아직 없으면 앱이 보내는 token 이벤트를 기다린다 (PushRegistrar 가 저장)
    return onNativePush((d) => {
      if (d.kind === 'token') setToken(d.token)
    })
  }, [])

  useEffect(() => {
    if (isLogined) setIsMember(true)
  }, [isLogined])

  useEffect(() => {
    if (!isApp || !token) return
    let cancelled = false
    getPushSettings(token)
      .then((s) => !cancelled && setSettings(s))
      .catch((e) => {
        console.warn('[push] 알림 설정 조회 실패', e)
        if (!cancelled)
          toast('알림 설정을 불러오지 못했어요. 잠시 후 다시 시도해 주세요')
      })
    return () => {
      cancelled = true
    }
  }, [isApp, token, isMember])

  const handleToggle = useCallback(
    async (key: SettingKey, next: boolean) => {
      if (!token || !settings || busyKey) return
      const prev = settings
      setSettings({ ...prev, [key]: next }) // 낙관적 반영
      setBusyKey(key)
      const res = await toggleNotificationSetting(
        { token, key, next, settings: prev },
        {
          updateSettings: updatePushSettings,
          requestPermission: requestPushPermission,
          toast: (m) => toast(m),
        },
      )
      setSettings(res.settings)
      setBusyKey(null)
    },
    [token, settings, busyKey],
  )

  const view = buildNotificationSettingsView({
    isApp: mounted && isApp,
    isMember,
    hasToken: !!token,
    permission,
    settings,
  })
  // 마운트 전에는 앱 여부를 몰라 '앱이 아님' 안내가 깜빡이지 않게 비워 둔다
  if (!mounted)
    return (
      <NotificationSettingsView
        view={{ kind: 'loading' }}
        onToggle={handleToggle}
      />
    )
  return (
    <NotificationSettingsView
      view={view}
      onToggle={handleToggle}
      busyKey={busyKey}
    />
  )
}
