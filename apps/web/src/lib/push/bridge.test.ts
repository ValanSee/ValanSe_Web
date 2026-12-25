import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  isPushSupported,
  onNativePush,
  requestPushPermission,
  requestPushStatus,
} from './bridge'

const postMessage = vi.fn()

beforeEach(() => {
  postMessage.mockReset()
})

afterEach(() => {
  delete window.__NATIVE_PUSH__
  delete window.ReactNativeWebView
})

function enableNativePush() {
  window.__NATIVE_PUSH__ = true
  window.ReactNativeWebView = { postMessage }
}

describe('푸시 브리지', () => {
  it('__NATIVE_PUSH__없으면_아무것도_하지_않는다', () => {
    window.ReactNativeWebView = { postMessage }
    expect(isPushSupported()).toBe(false)
    requestPushPermission()
    requestPushStatus()
    expect(postMessage).not.toHaveBeenCalled()
  })

  it('요청은_JSON_postMessage로_보낸다', () => {
    enableNativePush()
    expect(isPushSupported()).toBe(true)
    requestPushPermission()
    requestPushStatus()
    expect(postMessage).toHaveBeenNthCalledWith(
      1,
      '{"type":"push:requestPermission"}',
    )
    expect(postMessage).toHaveBeenNthCalledWith(
      2,
      '{"type":"push:getStatus"}',
    )
  })

  it('nativePush_이벤트를_콜백으로_전달', () => {
    const cb = vi.fn()
    const off = onNativePush(cb)
    const detail = { kind: 'token', token: 't', platform: 'ios' }
    window.dispatchEvent(new CustomEvent('nativePush', { detail }))
    expect(cb).toHaveBeenCalledWith(detail)
    off()
    window.dispatchEvent(new CustomEvent('nativePush', { detail }))
    expect(cb).toHaveBeenCalledTimes(1)
  })
})
