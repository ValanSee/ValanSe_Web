import MockAdapter from 'axios-mock-adapter'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  __resetRefreshStateForTest,
  authApi,
  configureApi,
  publicApi,
} from '../src/client'
import {
  getPushSettings,
  registerDevice,
  unlinkDevice,
  updatePushSettings,
} from '../src/endpoints/push'

let authMock: MockAdapter
let publicMock: MockAdapter
let token: string | null

beforeEach(() => {
  token = null
  configureApi({
    baseURL: 'https://api.test',
    getAccessToken: () => token,
    refresh: { getRefreshToken: () => null, saveTokens: () => {} },
  })
  authMock = new MockAdapter(authApi)
  publicMock = new MockAdapter(publicApi)
  __resetRefreshStateForTest()
})

describe('푸시 API', () => {
  it('registerDevice: 플랫폼을 서버 enum 으로 바꿔 PUT /push/devices 로 보낸다', async () => {
    publicMock.onPut('/push/devices').reply(200, { deviceId: 1 })
    await registerDevice('tok', 'ios', 26)
    expect(JSON.parse(publicMock.history.put[0].data)).toEqual({
      token: 'tok',
      platform: 'IOS',
      appVersion: 26,
    })
    await registerDevice('tok', 'android', 26)
    expect(JSON.parse(publicMock.history.put[1].data).platform).toBe('ANDROID')
  })

  it('registerDevice: 로그인 상태면 authApi 로 보낸다', async () => {
    token = 'access'
    authMock.onPut('/push/devices').reply(200, { deviceId: 1 })
    await registerDevice('tok', 'android', 26)
    expect(authMock.history.put).toHaveLength(1)
    expect(publicMock.history.put).toHaveLength(0)
  })

  it('unlinkDevice: 로그인 상태여도 Authorization 헤더 없이 publicApi 로 DELETE 한다', async () => {
    token = 'access'
    publicMock.onDelete('/push/devices/member').reply(204)
    await unlinkDevice('tok')
    expect(authMock.history.delete).toHaveLength(0)
    const req = publicMock.history.delete[0]
    expect(JSON.parse(req.data)).toEqual({ token: 'tok' })
    expect(req.headers?.Authorization).toBeUndefined()
  })

  it('getPushSettings: token 쿼리로 조회하고 로그인 여부에 따라 클라이언트를 고른다', async () => {
    publicMock.onGet('/push/settings').reply(200, { daily: true })
    await expect(getPushSettings('tok')).resolves.toEqual({ daily: true })
    expect(publicMock.history.get[0].params).toEqual({ token: 'tok' })

    token = 'access'
    authMock
      .onGet('/push/settings')
      .reply(200, { daily: true, comment: false, reply: true })
    await expect(getPushSettings('tok')).resolves.toEqual({
      daily: true,
      comment: false,
      reply: true,
    })
  })

  it('updatePushSettings: PUT /push/settings 에 token 과 patch 를 보내고 dailyChangedAt 을 받는다', async () => {
    publicMock
      .onPut('/push/settings')
      .reply(200, { daily: true, dailyChangedAt: '2026-12-13T20:00:00+09:00' })
    await expect(updatePushSettings('tok', { daily: true })).resolves.toEqual({
      daily: true,
      dailyChangedAt: '2026-12-13T20:00:00+09:00',
    })
    expect(JSON.parse(publicMock.history.put[0].data)).toEqual({
      token: 'tok',
      daily: true,
    })
  })
})
