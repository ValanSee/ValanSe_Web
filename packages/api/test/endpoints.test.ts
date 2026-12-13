import MockAdapter from 'axios-mock-adapter'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  __resetRefreshStateForTest,
  authApi,
  configureApi,
  publicApi,
} from '../src/client'
import {
  claimAnonymousVotes,
  voteOption,
  voteOptionAnonymous,
} from '../src/endpoints/votes'
import { fetchDailyToday } from '../src/endpoints/dailyVote'
import { fetchTrendingVotes } from '../src/endpoints/pages/valanse/trendingVoteApi'
import { fetchComments } from '../src/endpoints/comment/commentApi'
import { fetchMyComments } from '../src/endpoints/myComments'
import { runContentSeed } from '../src/endpoints/admin/contentSeed'
import { fetchReportedTargets } from '../src/endpoints/admin/reports'
import { unwrapList } from '../src/utils/pagedResponse'
import { testLogin } from '../src/endpoints/auth'

let authMock: MockAdapter
let publicMock: MockAdapter
let token: string | null
const onVoted = vi.fn()

beforeEach(() => {
  token = null
  onVoted.mockReset()
  configureApi({
    baseURL: 'https://api.test',
    getAccessToken: () => token,
    refresh: { getRefreshToken: () => null, saveTokens: () => {} },
    onVoted,
  })
  authMock = new MockAdapter(authApi)
  publicMock = new MockAdapter(publicApi)
  __resetRefreshStateForTest()
})

afterEach(() => {
  authMock.restore()
  publicMock.restore()
})

const voteResponse = (voted: boolean) => ({
  totalVoteCount: 3,
  voteOptionId: 7,
  voteOptionCount: 2,
  voted,
})

describe('투표', () => {
  it('voteOption: 투표하면 onVoted 를 부른다', async () => {
    token = 'A1'
    authMock.onPost('/votes/1/vote-options/7').reply(200, voteResponse(true))
    const res = await voteOption(1, 7)
    expect(res.voted).toBe(true)
    expect(onVoted).toHaveBeenCalledTimes(1)
  })

  it('voteOption: 취소(voted=false)는 onVoted 를 부르지 않는다', async () => {
    token = 'A1'
    authMock.onPost('/votes/1/vote-options/7').reply(200, voteResponse(false))
    await voteOption(1, 7)
    expect(onVoted).not.toHaveBeenCalled()
  })

  it('voteOptionAnonymous: X-Anon-Id 헤더로 비회원 투표한다', async () => {
    authMock
      .onPost('/votes/1/vote-options/7/anonymous')
      .reply((cfg) => [
        cfg.headers?.['X-Anon-Id'] === 'anon-123' ? 200 : 400,
        voteResponse(true),
      ])
    const res = await voteOptionAnonymous(1, 7, 'anon-123')
    expect(res.voted).toBe(true)
    expect(onVoted).toHaveBeenCalledTimes(1)
  })

  it('claimAnonymousVotes: 로그인 후 같은 X-Anon-Id 로 합친다', async () => {
    token = 'A1'
    authMock.onPost('/votes/anonymous/claim').reply((cfg) => [
      200,
      {
        claimed: cfg.headers?.['X-Anon-Id'] === 'anon-123' ? 2 : 0,
        merged: 0,
        dropped: 0,
        auth: cfg.headers?.Authorization,
      },
    ])
    const res = await claimAnonymousVotes('anon-123')
    expect(res).toMatchObject({ claimed: 2, auth: 'Bearer A1' })
  })
})

describe('공개 조회', () => {
  it('fetchTrendingVotes: 404 면 null', async () => {
    publicMock.onGet('/votes/trending').reply(404)
    await expect(fetchTrendingVotes(7)).resolves.toBeNull()
  })

  it('fetchTrendingVotes: days 파라미터를 보낸다', async () => {
    publicMock
      .onGet('/votes/trending', { params: { days: 7 } })
      .reply(200, { votes: [], requestedDays: 7 })
    await expect(fetchTrendingVotes(7)).resolves.toMatchObject({
      requestedDays: 7,
    })
  })

  it('fetchDailyToday: 204 면 null', async () => {
    publicMock.onGet('/daily-votes/today').reply(204, '')
    await expect(fetchDailyToday()).resolves.toBeNull()
  })

  it('fetchDailyToday: 로그인 상태면 토큰을 붙여 조회한다 (내 참여 정보 포함)', async () => {
    token = 'A1'
    authMock
      .onGet('/daily-votes/today')
      .reply((cfg) => [200, { voteId: 1, auth: cfg.headers?.Authorization }])
    await expect(fetchDailyToday()).resolves.toMatchObject({
      auth: 'Bearer A1',
    })
  })

  it('fetchComments: 인증 조회가 실패해도 비로그인 조회로 보여준다', async () => {
    token = 'BROKEN'
    authMock.onGet('/votes/5/comments').reply(500)
    publicMock
      .onGet('/votes/5/comments')
      .reply(200, { comments: [{ commentId: 1 }] })
    const res = await fetchComments(5)
    expect(res.comments).toHaveLength(1)
  })

  it('fetchMyComments: 배열 · 엔벨로프 응답을 모두 배열로 받는다', async () => {
    token = 'A1'
    authMock.onGet(/\/comments\/mine/).replyOnce(200, [{ id: 1 }])
    authMock
      .onGet(/\/comments\/mine/)
      .replyOnce(200, { comments: [{ id: 2 }], hasNext: false })
    await expect(fetchMyComments()).resolves.toEqual([{ id: 1 }])
    await expect(fetchMyComments()).resolves.toEqual([{ id: 2 }])
  })
})

describe('테스트 로그인 (테스트 서버 전용)', () => {
  it('testLogin: X-Test-Login-Key 헤더로 보내고 토큰 없이 공개 요청한다', async () => {
    token = 'OLD'
    publicMock.onPost('/auth/test/login').reply((cfg) => [
      cfg.headers?.['X-Test-Login-Key'] === 'k1' ? 200 : 401,
      {
        id: 9,
        accessToken: 'A',
        refreshToken: 'R',
        auth: cfg.headers?.Authorization ?? null,
      },
    ])
    await expect(testLogin('k1')).resolves.toMatchObject({
      id: 9,
      accessToken: 'A',
      auth: null,
    })
  })
})

describe('관리자 (cms)', () => {
  it('runContentSeed: 409 면 already-running', async () => {
    authMock.onPost('/admin/content-seed/run').reply(409)
    await expect(runContentSeed()).resolves.toBe('already-running')
  })

  it('fetchReportedTargets: 배열 응답은 hasNext=false 로 정규화한다', async () => {
    authMock.onGet('/report').replyOnce(200, [{ targetId: 1 }])
    authMock
      .onGet('/report')
      .replyOnce(200, { reports: [{ targetId: 2 }], hasNext: true })
    await expect(fetchReportedTargets({ type: 'VOTE' })).resolves.toEqual({
      reports: [{ targetId: 1 }],
      hasNext: false,
    })
    await expect(fetchReportedTargets({ type: 'VOTE' })).resolves.toEqual({
      reports: [{ targetId: 2 }],
      hasNext: true,
    })
  })
})

describe('unwrapList', () => {
  it('배열 · 엔벨로프 · 예상 밖 형태를 처리한다', () => {
    expect(unwrapList([1, 2], 'votes')).toEqual([1, 2])
    expect(unwrapList({ votes: [3] }, 'votes')).toEqual([3])
    expect(unwrapList({ other: [3] }, 'votes')).toEqual([])
    expect(unwrapList(null, 'votes')).toEqual([])
  })
})
