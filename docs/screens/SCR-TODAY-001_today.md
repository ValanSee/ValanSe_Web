# 화면 명세서: 오늘의 밸런스 모아보기 · 날짜별 결과

## 📌 기본 정보

| 항목 | 내용 |
|---|---|
| 화면 ID | SCR-TODAY-001 |
| 화면명 | 오늘의 밸런스 모아보기 (`/today`) · 날짜별 결과 (`/today/[date]`) |
| 경로 | `/today` · `/today/[date]` (`date` = `yyyy-MM-dd`) |
| 인증 필요 | ✗ (`(public)` 그룹, ISR) |
| 작성일 | 2026-11-26 |
| 관련 디자인 | 없음 (기존 토큰으로 구성) |

## 🎯 화면 목적

지난 오늘의 밸런스 결과를 목록으로 모아 보고(`/today`), 하루치 최종 결과(승리 선택지·득표율)를 확인한다(`/today/[date]`). 검색 유입용 SEO 랜딩 페이지를 겸한다.

## 🚪 진입 경로

- 홈 "오늘의 밸런스" 섹션의 `더보기` → `/today`
- 홈 "어제의 결과" 띠의 `결과 ›` → `/today/{어제 날짜}`
- `/today` 목록 항목 클릭 → `/today/{date}`
- 검색엔진 (sitemap 에 `/today` 와 지난 날짜 모두 등록)

## 📐 레이아웃 구성

### `/today`
1. **헤더**: 뒤로가기 + `지난 오늘의 밸런스` (모바일만. PC 는 헤더를 숨기고 본문 카드 안 h1 로 제목 표시)
2. **목록**: 날짜 최신순 카드 (날짜 · 질문 · `A% : B%`). 참여 0명인 날은 `A vs B · 참여 없음`
3. **더보기 버튼**: `nextCursor` 가 있을 때만

### `/today/[date]`
1. **헤더**: 뒤로가기 + `오늘의 밸런스 결과` (모바일만. PC 는 숨김)
2. **제목 영역**: 날짜 · 질문(h1) · `A vs B`
3. **결과 카드**: 승리 문구 · 결과 막대 · 총 참여 수. 참여 0명이면 막대 대신 `이날은 참여한 사람이 없었어요`
4. **링크**: `게임 보러 가기 ›`(`voteId` 있을 때) · `지난 오늘의 밸런스 모아보기 ›`

## 🧩 섹션별 상세 명세

### 목록 (`/today`)

**표시 데이터**

| 항목 | 출처 | 비고 |
|---|---|---|
| 날짜 | `items[].date` | `11월 25일 (화)` 형식. 문자열을 분해해 표기(시간대 이동 없음) |
| 질문 | `items[].question` | |
| 득표율 | `aCount`, `bCount` | `Math.round`, 합계 0 이면 `0 : 0`, null 은 0 취급 |
| 승리 강조 | `winner` | `A`/`B` 인 쪽 선택지를 primary 색으로 |

**사용자 액션**

- 항목 클릭 → `/today/{date}`
- `더보기` → `GET /daily-votes?cursor=&size=20` 클라이언트 조회 후 이어 붙임

**상태별 처리**

- **SSR**: `fetchDailyVotesForServer()` 첫 페이지, ISR `revalidate = 300`
- **로딩**: 더보기 버튼이 `불러오는 중…` 으로 바뀌고 비활성
- **에러**: SSR 실패 시 빈 목록. 더보기 실패 시 `불러오지 못했어요. 다시 시도해 주세요`
- **빈 상태**: `아직 지난 오늘의 밸런스가 없어요`

### 날짜별 결과 (`/today/[date]`)

**표시 데이터**

| 항목 | 출처 | 비고 |
|---|---|---|
| 승리 문구 | `winner` | `{선택지}파 승리!` / `무승부!` / 정산 전(`NONE`·null)이면 미표시 |
| 결과 막대 | `aCount`, `bCount` | 승리 쪽 primary, 진 쪽 회색, TIE 는 양쪽 primary |
| 게임 링크 | `voteId` | null 이면 `게임 보러 가기 ›` 미표시 |

**상태별 처리**

- **SSR**: `fetchDailyVoteByDateForServer(date)`, ISR `revalidate = 3600`
- **404**: `date` 가 `yyyy-MM-dd` 가 아니거나 존재하지 않는 날짜 → API 호출 없이 `notFound()`. API 가 없음·미래 날짜(404/204 → null)면 `notFound()`
- **조회 실패**(네트워크·5xx): 404 로 접지 않고 throw → 첫 렌더는 500 (ISR 캐시 안 됨), 재생성 중 실패면 이전 페이지 유지. `generateMetadata` 도 같은 조회라 함께 실패
- **메타데이터**: title `{질문} — {M월 D일} 오늘의 밸런스 결과`, description `{A} {a}% : {b}% {B}. …`, canonical `/today/{date}`

## 🔄 사용자 시나리오

**시나리오 1: 어제 결과 확인**

1. 홈 어제의 결과 띠에서 `결과 ›` 클릭
2. `/today/{어제}` 에서 득표율과 승리 선택지 확인
3. `게임 보러 가기 ›` 로 해당 투표 상세로 이동

**시나리오 2: 지난 결과 둘러보기**

1. 홈 `더보기` → `/today`
2. 항목 클릭해 결과 확인, 목록 끝에서 `더보기`

## ✅ 수용 기준 (Acceptance Criteria)

- Given 지난 결과가 있을 때 When `/today` 접속 Then 최신 날짜순 목록이 SSR HTML 에 포함된다
- Given 서버가 목록을 못 줄 때 When `/today` 접속 Then 빈 상태 문구가 보이고 오류 없이 렌더된다
- Given 잘못된 날짜(`/today/abc`) When 접속 Then 404
- Given `voteId` 가 null 인 요약 When 상세 접속 Then `게임 보러 가기 ›` 가 보이지 않는다

## ⚠️ 예외 상황

| 상황 | 처리 |
|---|---|
| `aCount`/`bCount` null (정산 전) | 0 으로 취급 |
| 미래 날짜 · 게임 없는 날짜 | 서버가 없음 응답 → 404 |
| 네트워크 오류 (SSR) | 목록은 빈 상태, 상세는 500 (404 로 1시간 캐시되지 않게 throw, 재생성 실패면 이전 페이지 유지) |

## 🔌 사용 API

| Method | Endpoint | 용도 |
|---|---|---|
| GET | `/daily-votes?cursor=&size=20` | 지난 목록 (SSR 첫 페이지 · 더보기) |
| GET | `/daily-votes/{date}` | 날짜별 요약 (SSR) |

## 🎨 디자인 토큰 참조

- 카드 배경 `bg-brand-gray-50`, 강조 `text-primary` · `bg-primary`
- 폰트 `typo-heading-04` · `typo-title-02/03` · `typo-body-*` · `typo-label-01`
- PC 는 기본 768px 컬럼 (`DESKTOP_PAGE_COLUMN`)

## 📎 관련 문서

- 관련 화면: `SCR-HOME-001.md` (오늘의 밸런스 카드 · 어제의 결과 띠), `SCR-POLL-001.md`
- sitemap: `apps/web/src/app/sitemap.ts` (`/today` priority 0.6 daily, 지난 날짜 monthly 0.6, 최대 10페이지)
