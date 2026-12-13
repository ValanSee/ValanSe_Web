# 글쓰기 퍼널 개선 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 글쓰기 폼 이탈 지점을 계측하고, 폼 UX를 고치고, `/create` 진입을 늘린다.

**Architecture:** 웹만 변경(서버 무변경). PR 3개를 쌓는다 — ① `feat/create-funnel-tracking`(origin/main 기준) → ② `feat/create-form-ux`(① 위) → ③ `feat/create-entry-cta`(② 위). PR base 는 모두 `main`, ①→②→③ 순서로 머지.

**Tech Stack:** Next.js App Router, React, Tailwind(디자인 토큰), GA4 `trackEvent`(`src/lib/analytics.ts`).

**Spec:** `docs/superpowers/specs/2026-12-13-create-funnel-design.md`

## Global Constraints

- 경로 기준: `apps/web/` (아래 파일 경로는 모두 이 안)
- 자동 테스트 러너 없음 → 각 Task 검증 = `pnpm exec tsc --noEmit` + `pnpm lint`(경고 포함 새 위반 0) + 로컬 브라우저(`pnpm dev`, 포트 3000) 확인
- GA 확인: 로컬에선 `window.gtag` 가 없으므로 콘솔에서 `window.gtag=(...a)=>console.log('[ga]',...a)` 로 바꾼 뒤 동작해 로그 확인
- 디자인 토큰만 사용(`[#HEX]` 금지, AGENTS.md §8). 커밋은 Conventional Commits(한글 설명)
- 페이지 변경 시 `docs/screens/*.md` 동기화(AGENTS.md §0~4, usecase-sync 스킬)
- 계측 호출은 절대 예외를 밖으로 던지지 않는다(`trackEvent` 가 이미 try/catch)

## Review Focus

- 임시저장 복원 후 바로 이탈 → `create_start` 가 복원만으로 발사되면 안 됨(사용자 입력·선택에서만)
- localStorage 불가(사파리 사생활 모드·용량 초과) → 임시저장만 조용히 실패, 폼은 정상
- 저장된 draft 형식이 깨졌거나 옛 형식(선택지 1개·5개, category 가 목록에 없는 값) → 무시하고 빈 폼
- 로그아웃 후 다른 계정 로그인 → 이전 draft 가 보이면 안 됨(`clearTokens` 에서 삭제)
- 로그인 사용자의 hasVoted 동기화 전 자리표시(placeholder) → CTA 자리도 같은 높이로 잡아 댓글이 밀리지 않음

---

### Task 1 (PR①): 글쓰기 계측 이벤트

**Files:**
- Modify: `src/lib/analytics.ts` (AnalyticsEventName 유니온)
- Modify: `src/components/pages/create/createPage.tsx`
- Modify: `docs/screens/SCR-CREATE-001_create.md`(저장소 루트 기준, 이벤트 표기 있으면 추가)

**Interfaces:**
- Produces: 이벤트 이름 `create_start` · `create_submit` · `create_fail`; `createPage.tsx` 안 `getMissingFields(): ('title'|'category'|'options')[]` (Task 3 이 재사용)

- [ ] **Step 1:** `AnalyticsEventName` 에 세 이름 추가, 각각 한 줄 JSDoc(`create_start`: 첫 입력·주제 선택 1회, `create_submit`: 완료 탭, `create_fail`: 업로드 실패)
- [ ] **Step 2:** `createPage.tsx` 에 `startedRef = useRef(false)` 와 `markStarted()` — false 일 때만 `trackEvent('create_start')` 후 true. 제목·썰·선택지 onChange, 주제 칩 onClick, 이미지 선택 성공 시 호출
- [ ] **Step 3:** `getMissingFields()` 순서 고정 `title → category → options`. `isValid = getMissingFields().length === 0` 로 대체
- [ ] **Step 4:** `submit` 맨 앞(`submitting` 가드 뒤)에서 `trackEvent('create_submit', { valid, missing: missing.join(',') || undefined })`. 현재 버튼은 invalid 면 disabled 라 valid=false 는 Task 3 부터 발생 — 정상
- [ ] **Step 5:** catch 에서 `trackEvent('create_fail', { status: (axios.isAxiosError(e) && e.response?.status) || 0 })` 후 기존 alert 유지
- [ ] **Step 6:** 검증 — tsc·lint 통과. 브라우저에서 gtag 스텁 후: 첫 글자 입력 시 `create_start` 1회, 두 번째 입력엔 없음; 모든 항목 채우고 완료 → `create_submit {valid:true}` → `create_vote`. 네트워크 탭에서 `/votes` 를 차단(Request blocking)하고 완료 → `create_fail {status:0}`. (실제 글 생성은 develop 서버로만 — `.env` 의 API 가 운영이면 생성 테스트 생략하고 차단 케이스만)
- [ ] **Step 7:** 커밋 `feat(create): 글쓰기 시작·완료 탭·실패 GA 이벤트 추가` (spec·plan 문서도 이 커밋 또는 직전 `docs:` 커밋에 포함)

### Task 2 (PR②): 임시저장 유틸 + 로그아웃 시 삭제

**Files:**
- Create: `src/utils/createDraft.ts`
- Modify: `src/utils/tokenUtils.ts` (`clearTokens`)

**Interfaces:**
- Produces:
  - `export const CREATE_DRAFT_KEY = 'valanse:create-draft'`
  - `export type CreateDraft = { title: string; category: VoteCategory | null; options: string[]; content: string }`
  - `export function loadCreateDraft(): CreateDraft | null` — 없음·파싱 실패·형식 불일치(options 길이 2~4 아님, 문자열 아님, category 가 `CATEGORIES` param 에 없음 → null 로 보정이 아니라 draft 전체 무시) 시 null. 모든 필드가 빈 값이면 null
  - `export function saveCreateDraft(d: CreateDraft): void` — 모든 필드 빈 값이면 삭제. 저장소 예외 무시
  - `export function clearCreateDraft(): void` — 예외 무시

- [ ] **Step 1:** `createDraft.ts` 작성(위 시그니처). `CATEGORIES` 는 `@/constants/category`
- [ ] **Step 2:** `clearTokens` 의 계정 단위 정리 블록에 `localStorage.removeItem('valanse:create-draft')` 추가(주석: 작성 중 글은 계정 단위). 순환 import 피하려 상수 대신 문자열 + 주석으로 `createDraft.ts` 언급
- [ ] **Step 3:** 검증 — tsc·lint. 브라우저 콘솔에서 `localStorage.setItem('valanse:create-draft','{bad')` 후 /create 진입 시 에러 없이 빈 폼(Task 3 연결 후 확인)
- [ ] **Step 4:** 커밋 `feat(create): 글쓰기 임시저장 유틸 추가`

### Task 3 (PR②): 폼 순서·하단 올리기 버튼·빠진 항목 안내·임시저장 연결

**Files:**
- Modify: `src/components/pages/create/createPage.tsx`
- Modify: `docs/screens/SCR-CREATE-001_create.md`

**Interfaces:**
- Consumes: Task 1 `getMissingFields()`, Task 2 `loadCreateDraft/saveCreateDraft/clearCreateDraft`
- Produces: 없음

- [ ] **Step 1:** 섹션 순서를 질문 → 주제 → 선택지 → 썰(선택) → 경고문으로 이동(마크업 이동만)
- [ ] **Step 2:** Header `trailing`(완료) 제거. 폼 아래에 `Button variant="primary" size="xl" fullWidth` '올리기'. 래퍼는 `sticky` 로 하단 탭바 바로 위에 붙게(모바일 `bottom` 은 탭바 실제 높이 — 브라우저에서 재서 safe-area 포함 값으로, PC `lg:` 는 탭바가 없으니 `lg:bottom-0`), 배경 `bg-card`. `disabled` 는 `submitting` 일 때만, 제출 중 라벨 '올리는 중…'
- [ ] **Step 3:** `const [showErrors, setShowErrors] = useState(false)`. submit 에서 missing 이 있으면 `setShowErrors(true)`, 첫 빠진 항목 섹션 ref 로 `scrollIntoView({ behavior: 'smooth', block: 'center' })` 후 return(이벤트는 Task 1 대로 먼저 발사). `showErrors` 일 때 빠진 항목 아래 `typo-body-c-02 text-destructive` 문구: 질문 "질문을 입력해주세요", 주제 "주제를 선택해주세요", 선택지 "선택지를 모두 입력해주세요". 항목을 채우면 그 문구는 사라짐(매 렌더 missing 재계산)
- [ ] **Step 4:** 마운트 시 `loadCreateDraft()` 가 있으면 상태 복원(선택지 이미지 없음) + `toast('작성 중이던 내용을 불러왔어요')`. 복원은 `markStarted` 를 부르지 않음
- [ ] **Step 5:** 제목·주제·선택지 텍스트·썰 변경 시 `saveCreateDraft` (복원 직후 첫 렌더 저장은 무해). 업로드 성공(`voteId` 있음) 시 `clearCreateDraft()` 후 이동
- [ ] **Step 6:** 검증 — tsc·lint. 브라우저(모바일 폭 390, PC 폭 1280): 버튼이 탭바와 겹치지 않음; 빈 폼에서 올리기 → 질문으로 스크롤 + 세 안내 문구, gtag 로그 `create_submit {valid:false, missing:'title,category,options'}`; 일부 입력 후 탭 이동했다 돌아오면 복원+토스트; 깨진 draft 주입 시 빈 폼; 콘솔 에러 0
- [ ] **Step 7:** 화면 명세 갱신(순서·버튼·안내·임시저장) 후 커밋 `feat(create): 하단 올리기 버튼·빠진 항목 안내·임시저장 적용`

### Task 4 (PR③): 투표 결과 아래 만들기 CTA

**Files:**
- Modify: `src/lib/analytics.ts` (`create_cta_click` 추가)
- Modify: `src/components/pages/poll/pollDetailPage.tsx:354-420` (결과·공유 버튼·placeholder 영역)
- Modify: `docs/screens/SCR-POLL-001_poll-detail.md`

**Interfaces:**
- Produces: 이벤트 `create_cta_click { vote_id: number }`

- [ ] **Step 1:** 공유 버튼 바로 아래, `data.hasVoted` 일 때 `Link href="/create?from=poll"` 카드: 왼쪽 `tabler:pencil-plus` 아이콘, 본문 2줄 "나도 이런 고민 있다면?"(`typo-body-c-02 text-brand-gray-200`) / "밸런스 게임 만들기"(`typo-label-02 text-foreground`), 오른쪽 `tabler:chevron-right`. 테두리 `border-brand-gray-75 rounded-2xl bg-card`, onClick `trackEvent('create_cta_click', { vote_id: data.voteId })`
- [ ] **Step 2:** `!synced && !data.hasVoted` placeholder 안에 같은 높이의 회색 자리 추가(공유 버튼 자리 다음)
- [ ] **Step 3:** `/create?from=poll` 은 AuthGuard 의 `/create` 판정에 그대로 걸림을 확인(`pathname` 기준이라 쿼리 무관) — 코드 변경 없음
- [ ] **Step 4:** 검증 — tsc·lint. 비회원 투표 후 카드 노출·클릭 시 gtag 로그 후 `/entry?redirect=%2Fcreate%3Ffrom%3Dpoll`; 로그인 사용자 이미 투표한 글 새로고침 시 댓글 위치 점프 없음(placeholder); 미투표 글엔 카드 없음
- [ ] **Step 5:** 명세 갱신 후 커밋 `feat(poll): 투표 결과 아래 밸런스 게임 만들기 CTA 추가`

### Task 5 (PR③): 로그인 화면 글쓰기 안내 문구

**Files:**
- Modify: `src/components/pages/entry/entryPage.tsx`
- Modify: `docs/screens/SCR-ENTRY-001_entry.md`

**Interfaces:**
- Consumes: `useSearchParams` 의 `redirect`(값은 `entryHrefWithRedirect` 가 붙인 인코딩된 경로)

- [ ] **Step 1:** `redirect` 가 `/create` 또는 `/create?`·`/create/` 로 시작하면 로그인 버튼 묶음 바로 위(말풍선 위)에 `typo-body-b-02 text-brand-gray-200` 한 줄 "밸런스 게임을 만들려면 로그인이 필요해요". `useSearchParams` 를 쓰는 컴포넌트는 기존 `Suspense` 경계 안에 둔다(없으면 이 문구만 작은 컴포넌트로 분리해 `Suspense` 로 감쌈)
- [ ] **Step 2:** 검증 — tsc·lint. 비로그인으로 하단 '만들기' 탭 → entry 에 문구; `/entry` 직접·`/entry?redirect=/my` 엔 문구 없음; 로그인 후 `/create` 로 복귀
- [ ] **Step 3:** 명세 갱신 후 커밋 `feat(entry): 글쓰기에서 온 경우 로그인 안내 문구 표시`

### Task 6: PR 생성

- [ ] **Step 1:** 각 브랜치 push 후 PR 3개(base `main`), 본문에 쌓인 순서(①→②→③)와 각 검증 결과·스크린샷 경로 기재. ②·③ 본문 첫 줄 "PR #① 머지 후 리뷰" 명시
- [ ] **Step 2:** 머지는 하지 않는다(사용자 결정)
