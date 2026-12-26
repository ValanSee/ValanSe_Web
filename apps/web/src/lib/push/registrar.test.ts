import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  PUSH_TOKEN_KEY,
  handleAuthChange,
  handleLogout,
  handleNativeToken,
  stripPushQuery,
} from './registrar'

const register = vi.fn().mockResolvedValue(undefined)
const unlink = vi.fn().mockResolvedValue(undefined)
const deps = { register, unlink, appVersion: 26 }

beforeEach(() => {
  register.mockClear()
  unlink.mockClear()
  window.localStorage.clear()
})

describe('푸시 토큰 등록', () => {
  it('token_이벤트가_오면_등록하고_저장한다', () => {
    handleNativeToken({ kind: 'token', token: 'tk', platform: 'ios' }, deps)
    expect(window.localStorage.getItem(PUSH_TOKEN_KEY)).toBe('tk')
    expect(register).toHaveBeenCalledWith('tk', 'ios', 26)
  })

  it('status_이벤트는_무시한다', () => {
    handleNativeToken({ kind: 'status', permission: 'granted' }, deps)
    expect(register).not.toHaveBeenCalled()
  })

  it('로그인하면_다시_등록한다', () => {
    window.localStorage.setItem(PUSH_TOKEN_KEY, 'tk')
    handleAuthChange(false, true, 'android', deps)
    expect(register).toHaveBeenCalledWith('tk', 'android', 26)
  })

  it('로그인_상태_변화가_아니면_등록하지_않는다', () => {
    window.localStorage.setItem(PUSH_TOKEN_KEY, 'tk')
    handleAuthChange(true, true, 'android', deps)
    handleAuthChange(true, false, 'android', deps)
    expect(register).not.toHaveBeenCalled()
  })

  it('저장된_토큰이_없으면_로그인해도_등록하지_않는다', () => {
    handleAuthChange(false, true, 'android', deps)
    expect(register).not.toHaveBeenCalled()
  })

  it('logout_액션이면_해제를_호출한다', () => {
    window.localStorage.setItem(PUSH_TOKEN_KEY, 'tk')
    handleLogout(deps)
    expect(unlink).toHaveBeenCalledWith('tk')
  })

  it('토큰이_없으면_해제하지_않고_실패해도_던지지_않는다', async () => {
    handleLogout(deps)
    expect(unlink).not.toHaveBeenCalled()
    window.localStorage.setItem(PUSH_TOKEN_KEY, 'tk')
    unlink.mockRejectedValueOnce(new Error('x'))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(() => handleLogout(deps)).not.toThrow()
    await Promise.resolve()
    await Promise.resolve()
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })
})

describe('push_open', () => {
  it('from_push_쿼리면_push_open을_보내고_지운다', () => {
    expect(stripPushQuery('/poll/12', '?from=push&type=comment&x=1')).toEqual({
      type: 'comment',
      next: '/poll/12?x=1',
    })
    expect(stripPushQuery('/', '?from=push&type=daily')).toEqual({
      type: 'daily',
      next: '/',
    })
  })

  it('from이_push가_아니면_null', () => {
    expect(stripPushQuery('/', '?from=abc')).toBeNull()
    expect(stripPushQuery('/', '')).toBeNull()
  })
})
