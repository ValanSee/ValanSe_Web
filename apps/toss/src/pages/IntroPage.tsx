import { useNavigate, useSearchParams } from 'react-router'
import { markIntroSeen } from '../lib/intro'

/** 서비스 소개 — 토스 로그인을 쓰는 미니앱은 첫 진입 인트로가 필수 */
export function IntroPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()

  const start = () => {
    markIntroSeen()
    const from = params.get('from')
    // 외부 경로로 튀지 않게 앱 안의 경로만 허용
    navigate(from && from.startsWith('/') ? from : '/', { replace: true })
  }

  const hero = (
    <div className="flex flex-1 flex-col justify-center gap-3">
      <p className="text-sm font-semibold text-primary">발란세</p>
      <h1 className="text-2xl font-bold leading-snug">
        둘 중 하나만 고른다면?
        <br />
        매일 새로운 밸런스 게임
      </h1>
      <p className="text-[15px] leading-relaxed text-brand-gray-200">
        두 선택지 중 하나에 투표하고, 다른 사람들은 무엇을 골랐는지 확인해
        보세요. 친구에게 보내 서로의 선택을 비교할 수도 있어요.
      </p>
    </div>
  )

  const notice = (
    <p className="text-xs text-brand-gray-100">
      일부 질문은 AI가 만들었어요. AI가 만든 질문에는 표시가 붙어 있어요.
    </p>
  )

  const startButton = (
    <button
      type="button"
      onClick={start}
      className="h-14 w-full rounded-2xl bg-primary text-base font-semibold text-primary-foreground"
    >
      시작하기
    </button>
  )

  return (
    <main className="flex min-h-dvh flex-col gap-6 px-5 pb-8 pt-10">
      {hero}
      {notice}
      {startButton}
    </main>
  )
}
