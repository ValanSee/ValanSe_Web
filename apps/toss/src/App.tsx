import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router'
import { hasSeenIntro } from './lib/intro'
import { IntroPage } from './pages/IntroPage'
import { HomePage } from './pages/HomePage'
import { PollPage } from './pages/PollPage'

/** 처음 들어온 사용자는 서비스 소개(인트로)부터 — 토스 로그인을 쓰는 미니앱은 인트로 필수 */
function RequireIntro({ children }: { children: React.ReactElement }) {
  const location = useLocation()
  if (hasSeenIntro()) return children
  const from = location.pathname + location.search
  return <Navigate to={`/intro?from=${encodeURIComponent(from)}`} replace />
}

export function App() {
  const intro = <IntroPage />
  const home = (
    <RequireIntro>
      <HomePage />
    </RequireIntro>
  )
  const poll = (
    <RequireIntro>
      <PollPage />
    </RequireIntro>
  )

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/intro" element={intro} />
        <Route path="/" element={home} />
        {/* 공유 링크: intoss://valanse/poll/{id} */}
        <Route path="/poll/:id" element={poll} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
