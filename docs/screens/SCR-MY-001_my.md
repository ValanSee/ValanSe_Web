# 화면 명세서: 내 정보 (My)

## 📌 기본 정보

| 항목 | 내용 |
|---|---|
| 화면 ID | SCR-MY-001 |
| 화면명 | 내 정보 |
| 경로 | `/my` |
| 인증 필요 | ✓ |
| 작성일 | 2026-05-16 |
| 최종 수정일 | 2026-12-25 |

## 🎯 화면 목적

내 프로필과 활동 이력(작성/투표/댓글), 계정 관리 진입점을 한 화면에 노출한다.

## 🚪 진입 경로

- 하단 네비게이션 "내 정보" 탭

## 📐 레이아웃 구성

1. **프로필 섹션** (MyProfileSection: 프로필 + 연결된 계정 + 회원 정보 + **내 포인트 진입**)
2. **활동 섹션** (MyActivitySection: 작성/투표/댓글 카운트 + 이동, 메뉴에 `출석 체크`·`주간 랭킹`). 카운트는 `GET /member/me/summary` 로 받아 표시 (불러오는 중 스켈레톤, 실패 시 `-`). 메뉴 · 계정 관리 행 글자는 `typo-label-02`(16px)
3. **앱 평가하기** (앱 WebView 에서만, 마운트 후 표시)
4. **계정 관리 섹션** (AccountControlSection: 로그아웃 / 계정 삭제)
5. **하단 네비게이션 바** — 루트 레이아웃에 고정 (README 공통: 탭 전환 슬라이드)

## 🧩 섹션별 상세 명세

### 1. 프로필 섹션

**표시 데이터**

| 항목 | 출처 | 비고 |
|---|---|---|
| 닉네임 | `fetchMypageDataThunk` | - |
| 프로필 이미지 | 동일 | - |
| 성별/나이/MBTI | 동일 | 선택 입력이라 입력한 값만 " · "로 이어 표시, 하나도 없으면 줄을 숨김 |

**사용자 액션**: 클릭 → `/my/edit` 이동

### 1-1. 내 포인트 진입 영역 (프로필 섹션 내)

**표시 데이터**

| 항목 | 출처 | 비고 |
|---|---|---|
| 현재 잔액 | `state.member.pointHistory[0].remainingPoint` | 캐시가 없으면 진입 시 `fetchPointHistoryThunk` 자동 호출 |

**사용자 액션**: 클릭 → `/my/point` 이동 (SCR-MY-POINT-001)

**상태별 처리**

- 잔액 fetch 전: 같은 크기(한 줄)의 텍스트 스켈레톤. 내 칭호도 칭호 목록을 받기 전에는 스켈레톤 (값이 오기 전 `-P` · `미장착` 이 먼저 보이지 않게)
- 빈 배열 / 실패: `-P` 표시 (silent fallback), 칭호 조회 실패 · 미장착은 `미장착`
- 프로필 설정 · 포인트 · 칭호 · 내 활동 · 차단한 사용자 · 탈퇴하기는 `<Link>` 이동 (prefetch)

### 2. 활동 섹션

| 항목 | 클릭 시 이동 |
|---|---|
| 내가 만든 게임 | `/my/created` |
| 내가 투표한 게임 | `/my/voted` |
| 내 댓글 | `/my/comment` |
| 출석 체크 | `/attendance` (SCR-ATTENDANCE-001) |
| 주간 랭킹 | `/ranking` (SCR-RANKING-001) |

### 3. 앱 평가하기

- 앱 WebView 에서만 보인다 (`isAppWebView`, 서버 렌더와 맞추려고 마운트 후 판단)
- 누르면 스토어 리뷰 화면으로 이동: iOS `itms-apps://…id6829772789?action=write-review`, Android `market://details?id=com.valanse` (`utils/storeReview.ts`), GA `store_review_open`
- 별도로 투표 5회 누적 후 앱이 `__NATIVE_REVIEW__` 를 알리면 네이티브 인앱 리뷰 창을 요청한다 (90일 쿨다운, GA `store_review_prompt`). Apple 5.6.1 때문에 웹 자체 리뷰 팝업은 두지 않는다

### 4. 계정 관리

- 알림 설정 → `/settings/notifications` (SCR-SETTINGS-NOTI-001). 앱 WebView(푸시 브리지)에서만, 마운트 후 표시
- 차단한 사용자 → `/my/blocks` (SCR-MY-BLOCKS-001)
- 로그아웃 (TODO: 확인)
- 계정 삭제 → `/account-deletion`

## 🔄 사용자 시나리오

**시나리오 1: 프로필 수정**

1. `/my` 진입
2. 프로필 영역 클릭
3. `/my/edit` 이동

## ⚠️ 예외 상황

| 상황 | 처리 |
|---|---|
| 탭 진입 로딩 | 모바일 · PC 모두 마이 모양 스켈레톤 (`mySkeletons.tsx`, loading.tsx · AuthGuard · 페이지가 같은 모양) |
| 하위 화면(/my/*) 진입 로딩 | 로고 로더 없이 그 화면 헤더 + 본문 스켈레톤 → 본문 |
| 마이페이지 데이터 로딩 실패 | 스켈레톤 → 에러 메시지 + 재시도 |
| 활동 개수 조회 실패 | 세 칸 모두 `-` (다른 섹션은 그대로 표시) |

## 🔌 사용 API

| Method | Endpoint | 용도 |
|---|---|---|
| GET | `/member/mypage` (via `fetchMypageDataThunk`) | 마이페이지 종합 데이터 |
| GET | `/member/point-history` (via `fetchPointHistoryThunk`) | 잔액 표시용. 진입 시 캐시 없으면 호출 (silent) |
| GET | `/member/me/summary` (via `fetchMemberSummary`) | 내 게임·투표한 게임·작성한 댓글 개수. 진입마다 호출, 활동 없으면 0 |

## 📎 관련 문서

- `SCR-MY-EDIT-001_my-edit.md`
- `SCR-MY-CREATED-001_my-created.md`
- `SCR-MY-VOTED-001_my-voted.md`
- `SCR-MY-COMMENT-001_my-comment.md`
- `SCR-MY-POINT-001_my-point.md`
- `SCR-RANKING-001_ranking.md`
- `SCR-ACCOUNT-001_account-deletion.md`
