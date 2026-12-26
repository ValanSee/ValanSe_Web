import { describe, expect, it, vi } from 'vitest'
import { handleVoteReflected } from './promptEvents'

describe('투표 반영 시 안내 트리거', () => {
  it('리뷰_요청이_예약되면_매일_안내는_건너뛴다', () => {
    const notify = vi.fn()
    handleVoteReflected(() => true, notify)
    expect(notify).not.toHaveBeenCalled()
  })

  it('리뷰_요청이_없으면_vote_트리거를_보낸다', () => {
    const notify = vi.fn()
    handleVoteReflected(() => false, notify)
    expect(notify).toHaveBeenCalledWith('vote')
  })
})
