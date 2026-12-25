/**
 * 로그인 사용자의 투표 상태(hasVoted) 동기화 전 선택지 자리에 보여주는 스켈레톤.
 * 노출 여부는 globals.css 의 `[data-poll-options-skeleton]` 규칙이 결정 (SSR 첫 페인트부터 적용되도록 CSS 로 제어).
 * 선택지 문구를 투명하게 깔아 실제 선택지와 같은 높이를 차지한다 (긴 문구가 줄바꿈돼도 동기화 후 밀리지 않게).
 */
export function PollOptionsSkeleton({
  hasImages,
  options,
  leaderText,
}: {
  hasImages: boolean
  options: { content: string }[]
  /** 투표 전 1위 답 문구 — 미투표로 밝혀졌을 때 그 줄이 생기며 밀리지 않게 자리만 잡는다 */
  leaderText?: string | null
}) {
  return (
    <div data-poll-options-skeleton aria-hidden>
      <div className="flex animate-pulse flex-col gap-4">
        {hasImages ? (
          <div className="flex gap-3">
            {/* 이미지형은 문구가 한 줄 말줄임이라 높이가 고정 → 두 칸만 */}
            {[0, 1].map((i) => (
              <div key={i} className="flex w-[152px] flex-col gap-2">
                <div className="h-[152px] rounded-xl bg-brand-gray-50" />
                <div className="h-12 rounded-xl bg-brand-gray-50" />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {options.map((option, idx) => (
              <div
                key={idx}
                className="flex min-h-14 items-center gap-3 rounded-xl bg-brand-gray-50 px-4 py-3"
              >
                <span className="invisible flex items-center gap-3">
                  <span className="typo-heading-06">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="typo-label-02">{option.content}</span>
                </span>
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-col gap-1">
          <div className="typo-label-03 w-20 rounded bg-brand-gray-50">
            <span className="invisible">0명 참여 중</span>
          </div>
          {leaderText && (
            <p className="typo-body-c-02 invisible">{leaderText}</p>
          )}
        </div>
      </div>
    </div>
  )
}
