'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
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
import { LOGIN_NEEDED } from '@/lib/push/dailyConsent'
import { readSavedPushToken } from '@/lib/push/registrar'
import {
  buildNotificationSettingsView,
  resolveIsMember,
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
  /** 조회 실패 시 다시 시도 */
  onRetry?: () => void
  /** 저장 중인 항목 (스위치 잠금) */
  busyKey?: SettingKey | null
}

/** 알림 설정 본문 (데이터 없이 그리기만 — 스토리에서도 쓴다) */
export function NotificationSettingsView({
  view,
  onToggle,
  onRetry,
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
      {view.kind === 'error' && (
        <div className="flex flex-col items-start gap-3 px-5 py-6">
          <p className="typo-body-b-01 text-brand-gray-200">
            알림 설정을 불러오지 못했어요
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="typo-label-02 rounded-lg bg-brand-gray-50 px-4 py-2 text-foreground"
          >
            다시 시도
          </button>
        </div>
      )}
      {view.kind === 'login-needed' && (
        <p className="typo-body-b-01 px-5 py-6 text-brand-gray-200">
          {LOGIN_NEEDED}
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
  const [hasAccessToken, setHasAccessToken] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const [loadForbidden, setLoadForbidden] = useState(false)
  // 조회 세대: 바뀐 뒤에 도착한 이전 토글 응답이 새 상태를 덮지 않게
  const epochRef = useRef(0)
  const [reloadCount, setReloadCount] = useState(0)
  const [settings, setSettings] = useState<PushSettings | null>(null)
  const [busyKey, setBusyKey] = useState<SettingKey | null>(null)

  useEffect(() => {
    const supported = isPushSupported()
    setIsApp(supported)
    setToken(readSavedPushToken())
    setMounted(true)
    if (!supported) return
    requestPushStatus()
    // 토큰이 아직 없으면 앱이 보내는 token 이벤트를 기다린다 (PushRegistrar 가 저장)
    return onNativePush((d) => {
      if (d.kind === 'token') setToken(d.token)
    })
  }, [])

  // 로그인·로그아웃·세션 만료로 바뀔 때마다 토큰 유무를 다시 읽는다
  useEffect(() => {
    setHasAccessToken(!!getAccessToken())
  }, [isLogined])

  const memberStatus = resolveIsMember({ isLogined, hasAccessToken })
  const isMember = memberStatus === 'member'

  // 회원 여부가 바뀌면 이전 모양의 설정을 버리고 다시 조회한다.
  // 복구 전(pending)에는 조회하지 않는다. 늦게 온 이전 응답은 cancelled 로 무시
  useEffect(() => {
    epochRef.current += 1
    setSettings(null)
    setLoadFailed(false)
    setLoadForbidden(false)
    setBusyKey(null)
    if (!isApp || !token || memberStatus === 'pending') return
    let cancelled = false
    getPushSettings(token)
      .then((s) => {
        if (!cancelled) setSettings(s)
      })
      .catch((e) => {
        const status = (e as { response?: { status?: number } })?.response
          ?.status
        if (status !== 403) console.warn('[push] 알림 설정 조회 실패', e)
        if (cancelled) return
        setLoadFailed(true)
        setLoadForbidden(status === 403)
      })
    return () => {
      cancelled = true
    }
  }, [isApp, token, memberStatus, reloadCount])

  const handleToggle = useCallback(
    async (key: SettingKey, next: boolean) => {
      if (!token || !settings || busyKey) return
      const prev = settings
      const epoch = epochRef.current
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
      if (epoch !== epochRef.current) return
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
    loadFailed,
    loadForbidden,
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
      onRetry={() => setReloadCount((n) => n + 1)}
      busyKey={busyKey}
    />
  )
}
