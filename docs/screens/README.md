# 화면 명세서 인덱스

이 폴더는 ValanSe Web 앱의 **모든 화면에 대한 단일 진실 공급원(Single Source of Truth)**입니다.

- 기획자: 화면의 목적과 사용자 흐름을 정의
- 디자이너: 레이아웃·디자인 토큰 협업
- 개발자: 구현 기준
- QA: 시나리오 기반 테스트 케이스 작성
- AI 에이전트: 작업 전 컨텍스트 확보 (`AGENTS.md` 참조)

## 보는 법

- **브라우저(dev only)**: `pnpm dev` 후 `/usecase/<SCR-ID>` 접속 (예: `/usecase/SCR-HOME-001`)
- **GitHub/IDE**: 이 폴더의 `.md` 파일 직접 열람

## SCR-ID 매핑

| SCR-ID | 경로 | 인증 | 파일 |
|---|---|---|---|
| SCR-HOME-001 | `/` | ✗ | [SCR-HOME-001_home.md](./SCR-HOME-001_home.md) |
| SCR-CREATE-001 | `/create` | ✓ | [SCR-CREATE-001_create.md](./SCR-CREATE-001_create.md) |
| SCR-ATTENDANCE-001 | `/attendance` | ✓ | [SCR-ATTENDANCE-001_attendance.md](./SCR-ATTENDANCE-001_attendance.md) |
| SCR-ACCOUNT-001 | `/account-deletion` | ✓ | [SCR-ACCOUNT-001_account-deletion.md](./SCR-ACCOUNT-001_account-deletion.md) |
| SCR-MY-001 | `/my` | ✓ | [SCR-MY-001_my.md](./SCR-MY-001_my.md) |
| SCR-MY-COMMENT-001 | `/my/comment` | ✓ | [SCR-MY-COMMENT-001_my-comment.md](./SCR-MY-COMMENT-001_my-comment.md) |
| SCR-MY-CREATED-001 | `/my/created` | ✓ | [SCR-MY-CREATED-001_my-created.md](./SCR-MY-CREATED-001_my-created.md) |
| SCR-MY-EDIT-001 | `/my/edit` | ✓ | [SCR-MY-EDIT-001_my-edit.md](./SCR-MY-EDIT-001_my-edit.md) |
| SCR-MY-POINT-001 | `/my/point` | ✓ | [SCR-MY-POINT-001_my-point.md](./SCR-MY-POINT-001_my-point.md) |
| SCR-MY-BLOCKS-001 | `/my/blocks` | ✓ | [SCR-MY-BLOCKS-001_my-blocks.md](./SCR-MY-BLOCKS-001_my-blocks.md) |
| SCR-SETTINGS-NOTI-001 | `/settings/notifications` | ✗ | [SCR-SETTINGS-NOTI-001_notifications.md](./SCR-SETTINGS-NOTI-001_notifications.md) |
| SCR-MY-TITLE-001 | `/my/titles` | ✓ | [SCR-MY-TITLE-001_my-titles.md](./SCR-MY-TITLE-001_my-titles.md) |
| SCR-MY-VOTED-001 | `/my/voted` | ✓ | [SCR-MY-VOTED-001_my-voted.md](./SCR-MY-VOTED-001_my-voted.md) |
| SCR-POLL-001 | `/poll/[id]` | ✓ | [SCR-POLL-001_poll-detail.md](./SCR-POLL-001_poll-detail.md) |
| SCR-BALANSE-001 | `/balanse` | ✗ | [SCR-BALANSE-001_balanse.md](./SCR-BALANSE-001_balanse.md) |
| SCR-ENTRY-001 | `/entry` | ✗ | [SCR-ENTRY-001_entry.md](./SCR-ENTRY-001_entry.md) |
| SCR-OAUTH-001 | `/oauth/kakao/redirect` | ✗ | [SCR-OAUTH-001_oauth-kakao.md](./SCR-OAUTH-001_oauth-kakao.md) |
| SCR-OAUTH-002 | `/oauth/apple/redirect` | ✗ | [SCR-OAUTH-002_oauth-apple.md](./SCR-OAUTH-002_oauth-apple.md) |
| SCR-ONBOARDING-001 | `/onboarding` | ✗ | [SCR-ONBOARDING-001_onboarding.md](./SCR-ONBOARDING-001_onboarding.md) |
| SCR-PRIVACY-001 | `/privacy` | ✗ | [SCR-PRIVACY-001_privacy.md](./SCR-PRIVACY-001_privacy.md) |
| SCR-TOPICS-001 | `/topics` | ✗ | [SCR-TOPICS-001_topics.md](./SCR-TOPICS-001_topics.md) |
| SCR-TOPICS-002 | `/topics/mt-ppt` | ✗ | [SCR-TOPICS-002_mt-ppt.md](./SCR-TOPICS-002_mt-ppt.md) |
| SCR-ABOUT-001 | `/about` | ✗ | [SCR-ABOUT-001_about.md](./SCR-ABOUT-001_about.md) |
| SCR-APP-001 | `/app` | ✗ | [SCR-APP-001_app-landing.md](./SCR-APP-001_app-landing.md) |
| SCR-TODAY-001 | `/today` · `/today/[date]` | ✗ | [SCR-TODAY-001_today.md](./SCR-TODAY-001_today.md) |
| SCR-RANKING-001 | `/ranking` | ✗ | [SCR-RANKING-001_ranking.md](./SCR-RANKING-001_ranking.md) |
| SCR-EVENT-001 | `/event/[code]` | ✗ (닉네임) | [SCR-EVENT-001_event-participant.md](./SCR-EVENT-001_event-participant.md) |
| SCR-EVENT-002 | `/event/[code]/host` | ✗ (사회자 키) | [SCR-EVENT-002_event-host.md](./SCR-EVENT-002_event-host.md) |
| SCR-EVENT-003 | `/event/[code]/screen` | ✗ | [SCR-EVENT-003_event-screen.md](./SCR-EVENT-003_event-screen.md) |

## 공통 레이아웃 (PC, `lg` ≥ 1024px)

> 2026-10-05 추가. 모바일·앱 WebView(`lg` 미만) 화면은 변경 없음.

모든 화면에 공통으로 적용되며, 개별 SCR 문서에는 PC 전용 레이아웃이 있는 경우만 따로 적는다.

- **상단 GNB** (`components/_shared/nav/desktopHeader.tsx`): 로고(→ `/`) · 홈 · 밸런스 메뉴, 우측 `밸런스 만들기`(→ `/create`) 와 `로그인`(→ `/entry?redirect=현재경로`) 또는 `마이`(→ `/my`). 로그인 버튼은 토큰 확인 후 표시하며 `/entry` · `/oauth` · `/onboarding` 에서는 숨김
- **하단 네비게이션 바**: 숨김 (GNB 가 대체)
- **본문**: 기본은 가운데 정렬 768px 컬럼 (`DESKTOP_PAGE_COLUMN`, 회색 배경 위 흰 컬럼). 홈·밸런스·투표 상세는 1200px 전용 레이아웃 (`DESKTOP_PAGE_WIDE`, 각 SCR 문서의 "PC 레이아웃" 참조)
- **푸터** (`components/_shared/desktopFooter.tsx`): 홈 · 밸런스게임 모음 · 인기 · 주제 추천(`/topics`) · MT 밸런스게임 PPT(`/topics/mt-ppt`) · 만들기, 카테고리별 `/balanse?category=*`, 개인정보 처리방침 · 모임·행사용 문의(구글폼, 새 탭) 링크 (내부 링크용)
- **바텀시트**(신고 · MBTI 선택): 화면 가운데 모달로 표시

## 공통: 탭 전환 슬라이드 · 하단 탭바 (모바일)

> 2026-11-22 추가.

- **하단 탭바 위치**: 페이지마다 렌더하지 않고 루트 `app/layout.tsx` 에 한 번만 둠 → 탭 이동 시 탭바가 재마운트·깜빡임 없이 유지. 표시 경로는 `navItems.ts` `BOTTOM_NAV_PATHS` (`/` · `/balanse` · `/create` · `/my` · `/about` · `/topics` · `/topics/mt-ppt`), `/poll/*` 등 그 외는 숨김
- **페이지 전환**: `app/template.tsx` → `RouteTransition` 이 pathname 기준으로 재마운트. 탭(홈·밸런스·만들기·마이 4탭, `NAV_ITEMS`) 간 이동은 탭 순서 기준 좌/우 슬라이드(250ms) + 페이드, 탭이 아닌 화면 이동·같은 탭은 페이드만. `/about` · `/topics` · `/topics/mt-ppt` 는 탭바는 보이지만 슬라이드 대상이 아니라 페이드. `prefers-reduced-motion` 이면 슬라이드 제거
  - (2026-11-29) 전환은 페이지 루트의 `header` 를 뺀 자식에만 걸고(`globals.css` `[data-route-enter]`) 투명도 0.6 에서 시작 → 탭 이동마다 헤더까지 깜빡이던 빈 프레임 제거. 첫 로드(직전 경로 없음)는 전환 없음. 홈 카드·카테고리·최신 카드의 자체 등장 애니메이션은 전환과 겹쳐 제거
- **탭 로딩 스켈레톤**: 밸런스·만들기·마이는 `loading.tsx` 에서 탭 모양 스켈레톤 표시. **모바일 전용** — PC(`lg`+)는 기존 로고 Loading 유지
- **PC**: 탭바 없음, 페이지·목록 전환 모두 슬라이드 없이 기존처럼 페이드 (밸런스 PC 는 기존 카드별 등장 애니메이션). 목록 내부 슬라이드는 SCR-BALANSE-001 · SCR-MY-* 참조

## 공통: 앱 업데이트 권장 모달 (앱 WebView)

> 2026-10-28 추가. 웹 브라우저에서는 뜨지 않음.

- `components/_shared/appUpdateChecker.tsx` 가 모든 화면에서 앱 버전(`window.__APP_VERSION__`, 앱 v23 부터 주입 · 없으면 구버전으로 간주)을 `constants/appVersion.ts` 의 `MIN_SUPPORTED_APP_VERSION` 과 비교
- 낮으면 팝업: "새 버전이 나왔어요" / "지금 버전에서는 일부 기능이 동작하지 않을 수 있어요." · `나중에` · `업데이트`
- `업데이트` → Play 스토어(`market://details?id=com.valanse`), `나중에` → 닫고 이번 실행(sessionStorage) 동안 다시 안 뜸
- `MIN_SUPPORTED_APP_VERSION = 0` 이면 꺼짐

## 신규 화면 추가 시

1. `_TEMPLATE.md`를 복사해서 `SCR-<도메인>-<번호>_<slug>.md`로 저장
2. 이 README의 매핑 표에 한 줄 추가
3. 화면 라우트가 추가되었다면 `src/app/...` 페이지 코드 수정과 함께 같은 PR에 포함

## 작성 규칙 (AGENTS.md와 동기화)

- 페이지 코드를 수정하면 해당 SCR-ID 문서도 같은 PR에서 업데이트
- 인증 여부, 경로, 진입 경로, 주요 사용자 액션이 바뀌면 반드시 반영
- "TODO" 섹션은 비워두지 말고 작성자가 모르는 항목임을 명시
