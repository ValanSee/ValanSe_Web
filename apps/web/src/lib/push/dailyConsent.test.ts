import { describe, expect, it, vi } from 'vitest'
import {
  LOGIN_NEEDED,
  SAVE_FAILED,
  saveDailyConsent,
  saveErrorMessage,
} from './dailyConsent'

describe('매일 동의 저장', () => {
  it('켜면_설정_저장후_권한_요청하고_동의_토스트', async () => {
    const calls: string[] = []
    const toast = vi.fn()
    const ok = await saveDailyConsent('tok', true, {
      updateSettings: async (token, patch) => {
        calls.push(`update:${token}:${JSON.stringify(patch)}`)
        return { daily: true, dailyChangedAt: '2026-12-25T20:00:00+09:00' }
      },
      requestPermission: () => calls.push('request'),
      toast,
    })
    expect(ok).toBe(true)
    expect(calls).toEqual(['update:tok:{"daily":true}', 'request'])
    expect(toast).toHaveBeenCalledWith(
      '2026.12.25 발란세 매일 알림 수신에 동의했어요',
    )
  })

  it('끄면_거부_토스트이고_권한_요청은_없다', async () => {
    const requestPermission = vi.fn()
    const toast = vi.fn()
    await saveDailyConsent('tok', false, {
      updateSettings: async () => ({
        daily: false,
        dailyChangedAt: '2026-12-25T20:00:00+09:00',
      }),
      requestPermission,
      toast,
    })
    expect(requestPermission).not.toHaveBeenCalled()
    expect(toast).toHaveBeenCalledWith(
      '2026.12.25 발란세 매일 알림 수신을 거부했어요',
    )
  })

  it('dailyChangedAt이_없어도_동의_토스트는_지금_날짜로_띄운다', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-25T16:00:00Z')) // KST 12-26 01:00
    const toast = vi.fn()
    await saveDailyConsent('tok', true, {
      updateSettings: async () => ({ dailyChangedAt: null }),
      requestPermission: () => {},
      toast,
    })
    vi.useRealTimers()
    expect(toast).toHaveBeenCalledWith(
      '2026.12.26 발란세 매일 알림 수신에 동의했어요',
    )
  })

  it('저장이_실패하면_권한을_요청하지_않고_실패_토스트', async () => {
    const requestPermission = vi.fn()
    const toast = vi.fn()
    const ok = await saveDailyConsent('tok', true, {
      updateSettings: async () => {
        throw new Error('fail')
      },
      requestPermission,
      toast,
    })
    expect(ok).toBe(false)
    expect(requestPermission).not.toHaveBeenCalled()
    expect(toast).toHaveBeenCalledWith(SAVE_FAILED)
  })

  it('403이면_받기와_설정_어느_쪽이든_같은_로그인_안내', async () => {
    const toast = vi.fn()
    const ok = await saveDailyConsent('tok', true, {
      updateSettings: async () => {
        throw { response: { status: 403 } }
      },
      requestPermission: vi.fn(),
      toast,
    })
    expect(ok).toBe(false)
    expect(toast).toHaveBeenCalledWith(LOGIN_NEEDED)
    expect(LOGIN_NEEDED).toBe(
      '이 기기는 회원 계정에 연결돼 있어요. 로그인하면 설정할 수 있어요',
    )
  })

  it('saveErrorMessage는_403만_로그인_안내', () => {
    expect(saveErrorMessage({ response: { status: 403 } })).toBe(LOGIN_NEEDED)
    expect(saveErrorMessage(new Error('x'))).toBe(SAVE_FAILED)
  })
})
