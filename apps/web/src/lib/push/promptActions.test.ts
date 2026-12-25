import { describe, expect, it, vi } from 'vitest'
import { acceptDailyPrompt, decideDailyPrompt } from './promptActions'
import { buildConsentToast } from './consentToast'

describe('받기 처리', () => {
  it('받기를_누르면_설정_저장후_권한_요청', async () => {
    const calls: string[] = []
    const toast = vi.fn()
    await acceptDailyPrompt('tok', {
      updateSettings: async (token, patch) => {
        calls.push(`update:${token}:${JSON.stringify(patch)}`)
        return { daily: true, dailyChangedAt: '2026-12-25T20:00:00+09:00' }
      },
      requestPermission: () => calls.push('request'),
      toast,
    })
    expect(calls).toEqual(['update:tok:{"daily":true}', 'request'])
    expect(toast).toHaveBeenCalledWith(
      '2026.12.25 발란세 매일 알림 수신에 동의했어요',
    )
  })

  it('dailyChangedAt이_없어도_동의_토스트는_지금_날짜로_띄운다', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-25T16:00:00Z')) // KST 12-26 01:00
    const toast = vi.fn()
    await acceptDailyPrompt('tok', {
      updateSettings: async () => ({ dailyChangedAt: null }),
      requestPermission: () => {},
      toast,
    })
    vi.useRealTimers()
    expect(toast).toHaveBeenCalledWith(
      '2026.12.26 발란세 매일 알림 수신에 동의했어요',
    )
  })

  it('설정_저장이_실패하면_권한을_요청하지_않는다', async () => {
    const requestPermission = vi.fn()
    const toast = vi.fn()
    const ok = await acceptDailyPrompt('tok', {
      updateSettings: async () => {
        throw new Error('fail')
      },
      requestPermission,
      toast,
    })
    expect(ok).toBe(false)
    expect(requestPermission).not.toHaveBeenCalled()
    expect(toast).toHaveBeenCalledTimes(1)
  })
})

describe('매일 안내 판단', () => {
  const base = {
    isSupported: () => true,
    readToken: () => 'tok' as string | null,
    readState: () => ({ shownCount: 0, laterAt: null }),
    getSettings: async () => ({ daily: false }),
  }

  it('앱이_아니면_안_띄운다', async () => {
    expect(
      await decideDailyPrompt({ ...base, isSupported: () => false }, 0),
    ).toBe(false)
  })

  it('저장된_토큰이_없으면_안_띄운다', async () => {
    expect(await decideDailyPrompt({ ...base, readToken: () => null }, 0)).toBe(
      false,
    )
  })

  it('서버에서_이미_켜져_있으면_안_띄운다', async () => {
    expect(
      await decideDailyPrompt(
        { ...base, getSettings: async () => ({ daily: true }) },
        0,
      ),
    ).toBe(false)
  })

  it('설정_조회가_실패하면_안_띄운다', async () => {
    expect(
      await decideDailyPrompt(
        {
          ...base,
          getSettings: async () => {
            throw new Error('x')
          },
        },
        0,
      ),
    ).toBe(false)
  })

  it('조건이_맞으면_띄운다', async () => {
    expect(await decideDailyPrompt(base, 0)).toBe(true)
  })
})

describe('동의 토스트 문구', () => {
  it('켬과_끔_문구를_만든다', () => {
    expect(buildConsentToast(true, '2026-12-25T20:00:00+09:00')).toBe(
      '2026.12.25 발란세 매일 알림 수신에 동의했어요',
    )
    expect(buildConsentToast(false, '2026-12-25T00:30:00+09:00')).toBe(
      '2026.12.25 발란세 매일 알림 수신을 거부했어요',
    )
  })
})
