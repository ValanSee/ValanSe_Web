import { describe, expect, it, vi } from 'vitest'
import { LOGIN_NEEDED } from './dailyConsent'
import {
  buildNotificationSettingsView,
  resolveIsMember,
  toggleNotificationSetting,
} from './settingsModel'

const memberSettings = { daily: true, comment: true, reply: false }

describe('알림 설정 화면 모델', () => {
  it('비회원은_매일_토글만_보인다', () => {
    const view = buildNotificationSettingsView({
      isApp: true,
      isMember: false,
      hasToken: true,
      permission: 'granted',
      settings: { daily: false },
    })
    expect(view.kind).toBe('ready')
    if (view.kind !== 'ready') return
    expect(view.toggles.map((t) => t.key)).toEqual(['daily'])
    expect(view.toggles[0].checked).toBe(false)
  })

  it('회원은_토글_3개', () => {
    const view = buildNotificationSettingsView({
      isApp: true,
      isMember: true,
      hasToken: true,
      permission: 'granted',
      settings: memberSettings,
    })
    expect(view.kind).toBe('ready')
    if (view.kind !== 'ready') return
    expect(view.toggles.map((t) => [t.key, t.checked])).toEqual([
      ['daily', true],
      ['comment', true],
      ['reply', false],
    ])
  })

  it('권한_granted가_아니면_안내가_보인다', () => {
    const base = {
      isApp: true,
      isMember: true,
      hasToken: true,
      settings: memberSettings,
    }
    for (const permission of ['denied', 'undetermined'] as const) {
      const view = buildNotificationSettingsView({ ...base, permission })
      expect(view.kind === 'ready' && view.showPermissionNotice).toBe(true)
    }
    // 앱의 status 응답 전(null)에는 안내를 깜빡이지 않는다
    const unknown = buildNotificationSettingsView({
      ...base,
      permission: null,
    })
    expect(unknown.kind === 'ready' && unknown.showPermissionNotice).toBe(false)
    const granted = buildNotificationSettingsView({
      ...base,
      permission: 'granted',
    })
    expect(granted.kind === 'ready' && granted.showPermissionNotice).toBe(false)
  })

  it('앱이_아니면_안내만_보이고_토큰이_없으면_대기한다', () => {
    const web = buildNotificationSettingsView({
      isApp: false,
      isMember: false,
      hasToken: false,
      permission: null,
      settings: null,
    })
    expect(web.kind).toBe('unsupported')
    const noToken = buildNotificationSettingsView({
      isApp: true,
      isMember: false,
      hasToken: false,
      permission: null,
      settings: null,
    })
    expect(noToken.kind).toBe('waiting-token')
  })
})

describe('토글 처리', () => {
  it('매일_토글을_켜면_동의_토스트', async () => {
    const calls: string[] = []
    const toast = vi.fn()
    const res = await toggleNotificationSetting(
      { token: 'tok', key: 'daily', next: true, settings: { daily: false } },
      {
        updateSettings: async (token, patch) => {
          calls.push(`update:${token}:${JSON.stringify(patch)}`)
          return { daily: true, dailyChangedAt: '2026-12-25T20:00:00+09:00' }
        },
        requestPermission: () => calls.push('request'),
        toast,
      },
    )
    expect(res).toEqual({ ok: true, settings: { daily: true } })
    expect(calls).toEqual(['update:tok:{"daily":true}', 'request'])
    expect(toast).toHaveBeenCalledWith(
      '2026.12.25 발란세 매일 알림 수신에 동의했어요',
    )
  })

  it('매일_토글을_끄면_거부_토스트이고_권한_요청은_없다', async () => {
    const requestPermission = vi.fn()
    const toast = vi.fn()
    await toggleNotificationSetting(
      { token: 'tok', key: 'daily', next: false, settings: { daily: true } },
      {
        updateSettings: async () => ({
          daily: false,
          dailyChangedAt: '2026-12-25T20:00:00+09:00',
        }),
        requestPermission,
        toast,
      },
    )
    expect(requestPermission).not.toHaveBeenCalled()
    expect(toast).toHaveBeenCalledWith(
      '2026.12.25 발란세 매일 알림 수신을 거부했어요',
    )
  })

  it('댓글_토글은_동의_토스트_없이_해당_항목만_바꾼다', async () => {
    const toast = vi.fn()
    const updateSettings = vi.fn(async () => ({ dailyChangedAt: null }))
    const res = await toggleNotificationSetting(
      { token: 'tok', key: 'comment', next: false, settings: memberSettings },
      { updateSettings, requestPermission: vi.fn(), toast },
    )
    expect(updateSettings).toHaveBeenCalledWith('tok', { comment: false })
    expect(toast).not.toHaveBeenCalled()
    expect(res).toEqual({
      ok: true,
      settings: { daily: true, comment: false, reply: false },
    })
  })

  it('실패하면_이전_설정으로_되돌리고_에러_토스트', async () => {
    const toast = vi.fn()
    const res = await toggleNotificationSetting(
      { token: 'tok', key: 'daily', next: true, settings: { daily: false } },
      {
        updateSettings: async () => {
          throw new Error('network')
        },
        requestPermission: vi.fn(),
        toast,
      },
    )
    expect(res).toEqual({ ok: false, settings: { daily: false } })
    expect(toast).toHaveBeenCalledWith(
      '알림 설정을 저장하지 못했어요. 잠시 후 다시 시도해 주세요',
    )
  })

  it('403이면_로그인_안내_토스트', async () => {
    const toast = vi.fn()
    await toggleNotificationSetting(
      { token: 'tok', key: 'daily', next: true, settings: { daily: false } },
      {
        updateSettings: async () => {
          throw { response: { status: 403 } }
        },
        requestPermission: vi.fn(),
        toast,
      },
    )
    expect(toast).toHaveBeenCalledWith(
      '이 기기는 회원 계정에 연결돼 있어요. 로그인하면 설정할 수 있어요',
    )
  })

  it('댓글_토글도_403이면_로그인_안내', async () => {
    const toast = vi.fn()
    await toggleNotificationSetting(
      { token: 'tok', key: 'comment', next: true, settings: memberSettings },
      {
        updateSettings: async () => {
          throw { response: { status: 403 } }
        },
        requestPermission: vi.fn(),
        toast,
      },
    )
    expect(toast).toHaveBeenCalledWith(LOGIN_NEEDED)
  })
})

describe('회원 여부 판단', () => {
  it('로그인_상태면_회원', () => {
    expect(resolveIsMember({ isLogined: true, hasAccessToken: true })).toBe(
      'member',
    )
  })
  it('로그인_상태가_아니고_토큰도_없으면_비회원', () => {
    expect(resolveIsMember({ isLogined: false, hasAccessToken: false })).toBe(
      'guest',
    )
  })
  it('토큰만_남아_있으면_복구_전이라_판단을_미룬다', () => {
    expect(resolveIsMember({ isLogined: false, hasAccessToken: true })).toBe(
      'pending',
    )
  })
})

describe('조회 실패 상태', () => {
  it('조회가_403이면_재시도_없는_로그인_안내', () => {
    const view = buildNotificationSettingsView({
      isApp: true,
      isMember: false,
      hasToken: true,
      permission: 'granted',
      settings: null,
      loadFailed: true,
      loadForbidden: true,
    })
    expect(view.kind).toBe('login-needed')
  })

  it('설정이_없고_실패했으면_error', () => {
    const view = buildNotificationSettingsView({
      isApp: true,
      isMember: false,
      hasToken: true,
      permission: 'granted',
      settings: null,
      loadFailed: true,
    })
    expect(view.kind).toBe('error')
  })
})
