# 화면 명세서: 앱 다운로드 랜딩 (App)

## 📌 기본 정보

| 항목 | 내용 |
|---|---|
| 화면 ID | SCR-APP-001 |
| 화면명 | 앱 다운로드 랜딩 |
| 경로 | `/app` |
| 인증 필요 | ✗ |
| 작성일 | 2026-10-28 |
| 최종 수정일 | 2026-11-29 |
| 관련 디자인 | 없음 (Play 스토어 스크린샷 · 그래픽 이미지 톤 재사용) |

## 🎯 화면 목적

앱을 소개하고 스토어로 보내는 랜딩. 스토어 등록정보의 웹사이트 · SNS 공유용 링크로 쓰고, "밸런스게임 앱" 검색 유입을 받는다.

## 🚪 진입 경로

- PC 푸터 `안내` › `앱 다운로드`
- 검색 결과 (sitemap 등록, canonical `/app`) · `/llms.txt` 주요 페이지
- 직접 URL (스토어 · 공유 링크)

## 🖥️ 렌더링 (SEO)

- API 호출 없는 정적 페이지 (서버 컴포넌트)
- title `ValanSe(발란세) 앱 다운로드 · 밸런스게임 투표 앱`, canonical `/app`
- JSON-LD: MobileApplication (ANDROID, IOS, `installUrl` Google Play · App Store, 무료) · BreadcrumbList (홈 › 앱 다운로드)

## 📐 레이아웃 구성

1. **헤더** (모바일 전용, 뒤로가기 · `앱 다운로드`)
2. **히어로** — 보라 그라데이션, 태그 `A vs B 밸런스게임`, h1, 설명, 스토어 버튼, `설치 없이 웹에서 바로 시작하기` (`/`)
3. **기능 소개 3개** — 제목 · 설명 + 앱 화면 캡처 (`public/assets/app/home · result · create.png`, 660×1434. 2026-12-05 현재 UI 로 재캡처: 홈은 비로그인 · 결과는 성별 막대 · 만들기는 예시 입력) — `PhoneFrame` 으로 iPhone 모양(베젤 · 측면 버튼 · 다이나믹 아일랜드 · SVG 상태바 · 홈 인디케이터)
   - PC 에서는 좌우 배치를 번갈아 바꿈
4. **하단 CTA** — 스토어 버튼 반복

하단 네비게이션 바는 두지 않는다 (랜딩 단독 페이지).

## 🧩 섹션별 상세 명세

### 스토어 버튼

- `Google Play에서 받기` — `PLAY_STORE_URL` (`constants/about.ts`), 새 탭
- `App Store에서 받기` — `APP_STORE_URL` (`constants/about.ts`), 새 탭 (iOS 출시 2026-11-24)

## ⚠️ 예외 상황

해당 없음 (네트워크 의존성 없음)

## 🔌 사용 API

없음

## 📎 관련 문서

- `SCR-ABOUT-001_about.md`
