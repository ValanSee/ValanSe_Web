import { describe, expect, it, vi } from 'vitest'
import { decideDailyPrompt, handleOptinStatus } from './promptActions'
import { buildConsentToast } from './consentToast'

describe('받기 뒤 권한 결과', () => {
  it('거절이면_측정하고_설정_안내_토스트', () => {
    const track = vi.fn()
    const toast = vi.fn()
    handleOptinStatus('comment', 'denied', { track, toast })
    expect(track).toHaveBeenCalledWith('comment', 'denied')
    expect(toast).toHaveBeenCalledWith('휴대폰 설정에서 알림을 켜 주세요')
  })

  it('허용이면_아무것도_안_한다', () => {
    const track = vi.fn()
    const toast = vi.fn()
    handleOptinStatus('daily', 'granted', { track, toast })
    expect(track).not.toHaveBeenCalled()
    expect(toast).not.toHaveBeenCalled()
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
