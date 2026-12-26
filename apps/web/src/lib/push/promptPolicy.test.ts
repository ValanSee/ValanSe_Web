import { beforeEach, describe, expect, it } from 'vitest'
import {
  DAILY_PROMPT_KEY,
  readDailyPromptState,
  recordDailyPromptLater,
  shouldShowCommentPrompt,
  shouldShowDailyPrompt,
} from './promptPolicy'

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.UTC(2026, 11, 25)

beforeEach(() => {
  window.localStorage.clear()
})

describe('매일 알림 안내 노출', () => {
  it('첫_투표_뒤에_띄운다', () => {
    expect(shouldShowDailyPrompt(readDailyPromptState(), NOW, false)).toBe(true)
  })

  it('매일알림_켜져있으면_안_띄운다', () => {
    expect(shouldShowDailyPrompt(readDailyPromptState(), NOW, true)).toBe(false)
  })

  it('나중에_7일_안에는_안_띄운다', () => {
    recordDailyPromptLater(NOW)
    const state = readDailyPromptState()
    expect(shouldShowDailyPrompt(state, NOW + 6 * DAY, false)).toBe(false)
    expect(shouldShowDailyPrompt(state, NOW + 7 * DAY, false)).toBe(true)
  })

  it('세번_미루면_다시_띄우지_않는다', () => {
    recordDailyPromptLater(NOW)
    recordDailyPromptLater(NOW + 7 * DAY)
    recordDailyPromptLater(NOW + 14 * DAY)
    expect(readDailyPromptState().shownCount).toBe(3)
    expect(
      shouldShowDailyPrompt(readDailyPromptState(), NOW + 60 * DAY, false),
    ).toBe(false)
  })

  it('저장값이_깨져_있으면_처음처럼_본다', () => {
    window.localStorage.setItem(DAILY_PROMPT_KEY, '{oops')
    expect(readDailyPromptState()).toEqual({ shownCount: 0, laterAt: null })
  })
})

describe('댓글 알림 안내 노출', () => {
  it('댓글안내는_권한_granted면_안_띄운다', () => {
    expect(shouldShowCommentPrompt(true, 'granted', false)).toBe(false)
    expect(shouldShowCommentPrompt(true, 'denied', false)).toBe(true)
    expect(shouldShowCommentPrompt(true, 'undetermined', false)).toBe(true)
  })

  it('댓글안내는_비회원에게_안_띄운다', () => {
    expect(shouldShowCommentPrompt(false, 'undetermined', false)).toBe(false)
  })

  it('댓글안내는_한_번만_띄운다', () => {
    expect(shouldShowCommentPrompt(true, 'undetermined', true)).toBe(false)
  })
})
