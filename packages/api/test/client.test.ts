import MockAdapter from 'axios-mock-adapter'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  __resetRefreshStateForTest,
  authApi,
  configureApi,
  publicApi,
  type ApiConfig,
} from '../src/client'

const BASE = 'https://api.test'

let authMock: MockAdapter
let publicMock: MockAdapter

/** 웹과 같은 방식(localStorage 대신 메모리)의 토큰 저장소 */
function setupWebLike(initial: {
  access: string | null
  refresh: string | null
}) {
  const store = { ...initial }
  const hooks = {
    clearTokens: vi.fn(() => {
      store.access = null
      store.refresh = null
    }),
    saveTokens: vi.fn((a: string, r: string) => {
      store.access = a
      store.refresh = r
    }),
    onLogout: vi.fn(),
    onReissueRejected: vi.fn(),
  }
  const config: ApiConfig = {
    baseURL: BASE,
    getAccessToken: () => store.access,
    refresh: {
      getRefreshToken: () => store.refresh,
      saveTokens: hooks.saveTokens,
    },
    clearTokens: hooks.clearTokens,
    onLogout: hooks.onLogout,
    onReissueRejected: hooks.onReissueRejected,
  }
  configureApi(config)
  return { store, hooks }
}

beforeEach(() => {
  authMock = new MockAdapter(authApi)
  publicMock = new MockAdapter(publicApi)
  __resetRefreshStateForTest()
})

afterEach(() => {
  authMock.restore()
  publicMock.restore()
})

describe('configureApi', () => {
  it('baseURL 을 두 인스턴스에 적용한다', () => {
    setupWebLike({ access: null, refresh: null })
    expect(authApi.defaults.baseURL).toBe(BASE)
    expect(publicApi.defaults.baseURL).toBe(BASE)
  })
})

describe('authApi 요청 인터셉터', () => {
  it('accessToken 이 있으면 Bearer 헤더를 붙인다', async () => {
    setupWebLike({ access: 'A1', refresh: 'R1' })
    authMock
      .onGet('/me')
      .reply((cfg) => [200, { auth: cfg.headers?.Authorization }])
    const res = await authApi.get('/me')
    expect(res.data.auth).toBe('Bearer A1')
  })

  it('토큰이 없으면 헤더를 붙이지 않는다', async () => {
    setupWebLike({ access: null, refresh: null })
    authMock
      .onGet('/me')
      .reply((cfg) => [200, { auth: cfg.headers?.Authorization ?? null }])
    const res = await authApi.get('/me')
    expect(res.data.auth).toBeNull()
  })

  it('publicApi 는 토큰이 있어도 헤더를 붙이지 않는다', async () => {
    setupWebLike({ access: 'A1', refresh: 'R1' })
    publicMock
      .onGet('/votes')
      .reply((cfg) => [200, { auth: cfg.headers?.Authorization ?? null }])
    const res = await publicApi.get('/votes')
    expect(res.data.auth).toBeNull()
  })
})

describe('401 → 토큰 재발급 (web · toss)', () => {
  it('재발급 후 새 토큰으로 원래 요청을 다시 보낸다', async () => {
    const { store, hooks } = setupWebLike({ access: 'OLD', refresh: 'R1' })
    authMock
      .onPost('/auth/reissue', { refreshToken: 'R1' })
      .reply(200, { accessToken: 'NEW' })
    authMock
      .onGet('/me')
      .reply((cfg) =>
        cfg.headers?.Authorization === 'Bearer NEW'
          ? [200, { ok: true }]
          : [401],
      )

    const res = await authApi.get('/me')

    expect(res.data).toEqual({ ok: true })
    expect(hooks.saveTokens).toHaveBeenCalledWith('NEW', 'R1')
    expect(store.access).toBe('NEW')
    expect(hooks.onLogout).not.toHaveBeenCalled()
  })

  it('동시에 401 이 나도 재발급은 한 번만 하고 모두 다시 보낸다', async () => {
    setupWebLike({ access: 'OLD', refresh: 'R1' })
    let reissueCalls = 0
    authMock.onPost('/auth/reissue').reply(() => {
      reissueCalls += 1
      return new Promise((resolve) =>
        setTimeout(() => resolve([200, { accessToken: 'NEW' }]), 20),
      )
    })
    authMock
      .onGet(/\/item\/\d/)
      .reply((cfg) =>
        cfg.headers?.Authorization === 'Bearer NEW'
          ? [200, { url: cfg.url }]
          : [401],
      )

    const results = await Promise.all([
      authApi.get('/item/1'),
      authApi.get('/item/2'),
      authApi.get('/item/3'),
    ])

    expect(reissueCalls).toBe(1)
    expect(results.map((r) => r.data.url)).toEqual([
      '/item/1',
      '/item/2',
      '/item/3',
    ])
  })

  it('refreshToken 이 없으면 토큰을 지우고 로그아웃한 뒤 실패한다', async () => {
    const { hooks } = setupWebLike({ access: 'OLD', refresh: null })
    authMock.onGet('/me').reply(401)

    await expect(authApi.get('/me')).rejects.toMatchObject({
      response: { status: 401 },
    })
    expect(hooks.clearTokens).toHaveBeenCalled()
    expect(hooks.onLogout).toHaveBeenCalled()
    expect(hooks.onReissueRejected).not.toHaveBeenCalled()
  })

  it('재발급 요청이 실패하면 로그아웃하고 로그인 화면 이동 콜백을 부른다', async () => {
    const { store, hooks } = setupWebLike({ access: 'OLD', refresh: 'EXPIRED' })
    authMock.onPost('/auth/reissue').reply(401)
    authMock.onGet('/me').reply(401)

    await expect(authApi.get('/me')).rejects.toBeTruthy()
    expect(hooks.onReissueRejected).toHaveBeenCalledTimes(1)
    expect(hooks.onLogout).toHaveBeenCalled()
    expect(store.access).toBeNull()
    expect(store.refresh).toBeNull()
  })

  it('401 이 아닌 오류는 재발급하지 않고 그대로 실패한다', async () => {
    const { hooks } = setupWebLike({ access: 'A1', refresh: 'R1' })
    authMock.onGet('/me').reply(500)

    await expect(authApi.get('/me')).rejects.toMatchObject({
      response: { status: 500 },
    })
    expect(hooks.saveTokens).not.toHaveBeenCalled()
    expect(hooks.onLogout).not.toHaveBeenCalled()
  })

  it('재시도한 요청이 또 401 이면 다시 재발급하지 않는다 (무한 루프 방지)', async () => {
    setupWebLike({ access: 'OLD', refresh: 'R1' })
    let reissueCalls = 0
    authMock.onPost('/auth/reissue').reply(() => {
      reissueCalls += 1
      return [200, { accessToken: 'NEW' }]
    })
    authMock.onGet('/me').reply(401)

    await expect(authApi.get('/me')).rejects.toMatchObject({
      response: { status: 401 },
    })
    expect(reissueCalls).toBe(1)
  })
})

describe('401 → refresh 없는 설정 (cms)', () => {
  it('onUnauthorized 를 부르고 실패를 그대로 넘긴다', async () => {
    const onUnauthorized = vi.fn()
    configureApi({
      baseURL: BASE,
      getAccessToken: () => 'ADMIN',
      onUnauthorized,
    })
    authMock.onGet('/admin/comments').reply(401)

    await expect(authApi.get('/admin/comments')).rejects.toMatchObject({
      response: { status: 401 },
    })
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })

  it('401 이 아니면 onUnauthorized 를 부르지 않는다', async () => {
    const onUnauthorized = vi.fn()
    configureApi({
      baseURL: BASE,
      getAccessToken: () => 'ADMIN',
      onUnauthorized,
    })
    authMock.onGet('/admin/comments').reply(403)

    await expect(authApi.get('/admin/comments')).rejects.toBeTruthy()
    expect(onUnauthorized).not.toHaveBeenCalled()
  })
})
