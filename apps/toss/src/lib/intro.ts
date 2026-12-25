const INTRO_KEY = 'valanse_toss_intro_seen'

export const hasSeenIntro = () => {
  try {
    return localStorage.getItem(INTRO_KEY) === '1'
  } catch {
    // 저장소를 못 쓰면 매번 인트로를 보여주지 않는다
    return true
  }
}

export const markIntroSeen = () => {
  try {
    localStorage.setItem(INTRO_KEY, '1')
  } catch {
    // 무시
  }
}
