import MockAdapter from 'axios-mock-adapter'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { authApi, configureApi } from '../src/client'
import { fetchPollDetail } from '../src/endpoints/poll'
import { anonHeaders, getOrCreateAnonId } from '../src/utils/anonId'

const ANON = '123e4567-e89b-12d3-a456-426614174000'

let mock: MockAdapter
let token: string | null
let storage: Record<string, string>

beforeEach(() => {
  token = null
  storage = {}
  // anonId 는 브라우저 localStorage 를 쓴다 → 메모리 저장소로 흉내
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (k: string) => storage[k] ?? null,
      setItem: (k: string, v: string) => {
        storage[k] = v
      },
    },
    crypto: { randomUUID: () => ANON },
  })
  configureApi({ baseURL: 'https://api.test', getAccessToken: () => token })
  mock = new MockAdapter(authApi)
})

afterEach(() => {
  mock.restore()
  vi.unstubAllGlobals()
})

describe('anonId', () => {
  it('없으면 UUID 를 만들어 저장하고, 다음엔 같은 값을 돌려준다', () => {
    expect(getOrCreateAnonId()).toBe(ANON)
    expect(storage.valanse_anon_id).toBe(ANON)
    expect(getOrCreateAnonId()).toBe(ANON)
  })

  it('손상된 값은 없는 것으로 보고 헤더를 붙이지 않는다', () => {
    storage.valanse_anon_id = 'not-a-uuid'
    expect(anonHeaders()).toEqual({})
  })

  it('비회원이면 X-Anon-Id, 로그인 상태면 헤더 없음', () => {
    storage.valanse_anon_id = ANON
    expect(anonHeaders()).toEqual({ 'X-Anon-Id': ANON })
    token = 'A1'
    expect(anonHeaders()).toEqual({})
  })
})

describe('fetchPollDetail', () => {
  it('비회원은 X-Anon-Id 로 조회해 내 투표 여부를 받는다', async () => {
    storage.valanse_anon_id = ANON
    mock
      .onGet('/votes/27')
      .reply((cfg) => [
        200,
        { voteId: 27, hasVoted: cfg.headers?.['X-Anon-Id'] === ANON },
      ])
    await expect(fetchPollDetail(27)).resolves.toMatchObject({ hasVoted: true })
  })

  it('로그인 상태면 토큰으로 조회한다', async () => {
    token = 'A1'
    mock
      .onGet('/votes/27')
      .reply((cfg) => [
        200,
        {
          voteId: 27,
          auth: cfg.headers?.Authorization,
          anon: cfg.headers?.['X-Anon-Id'] ?? null,
        },
      ])
    await expect(fetchPollDetail(27)).resolves.toMatchObject({
      auth: 'Bearer A1',
      anon: null,
    })
  })
})
