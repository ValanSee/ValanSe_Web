/** 알림 안내를 띄울 만한 순간: 투표가 반영됨 / 글·댓글을 씀 */
export type PushPromptTrigger = 'vote' | 'write'

type Listener = (trigger: PushPromptTrigger) => void

const listeners = new Set<Listener>()

/** 투표 반영 시: 앱 리뷰 요청이 예약된 투표에서는 매일 알림 안내를 건너뛴다 */
export function handleVoteReflected(
  recordReview: () => boolean,
  notify: (trigger: PushPromptTrigger) => void = notifyPushPromptTrigger,
): void {
  if (!recordReview()) notify('vote')
}

/** 화면·API 콜백에서 호출. 실제로 띄울지는 PushPromptHost 가 정한다 */
export function notifyPushPromptTrigger(trigger: PushPromptTrigger): void {
  listeners.forEach((l) => l(trigger))
}

export function subscribePushPromptTrigger(cb: Listener): () => void {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}
