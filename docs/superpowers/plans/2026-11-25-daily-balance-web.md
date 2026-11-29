# 오늘의 밸런스 — 웹·CMS 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 홈 맨 위 오늘의 밸런스 큰 카드(실시간 자정 타이머, 비율, +3P 칩), 어제의 결과 띠, `/today`·`/today/[date]` 모아보기, CMS 예약 화면을 서버 API(`/daily-votes/**`, `/admin/daily-votes/**`)에 연결한다.

**Architecture:** 홈은 지금처럼 `(public)` ISR(60초) + 비로그인 SSR로 `/daily-votes/today`를 받는다. 로그인 사용자는 마운트 후 토큰으로 다시 조회해 내 참여(`my`)와 차단 여부를 채운다. 카드와 띠는 props만 받는 표시 컴포넌트와 데이터 컨테이너로 나누고, 표시 컴포넌트는 Storybook 스토리로 상태별 화면을 검증한다. 웹에는 단위 테스트 러너가 없으므로 검증은 `lint` + `tsc` + `build` + Storybook/브라우저 확인으로 한다.

**Tech Stack:** Next.js(App Router), React, TypeScript, Tailwind(디자인 토큰), axios(`authApi`/`publicApi`), Storybook 10, pnpm workspace(`valanse-web`, `valanse-cms`)

**Spec:** `docs/superpowers/specs/2026-11-25-daily-balance-design.md`
**Server contract:** `docs/superpowers/plans/2026-11-25-daily-balance-server.md` Task 9·10 (서버 브랜치 `feat/daily-balance`에 구현 완료)

**작업 브랜치:** 이 저장소 `docs/daily-balance-spec`에서 `feat/daily-balance-web`을 만든다(스펙·계획 커밋 포함). PR base는 `main`.

## Global Constraints

- 디자인 토큰만 쓴다: `bg-primary`·`bg-brand-*`·`text-*`·`.typo-*`. `[#HEX]` 임의값은 금지(ESLint warn). 그라디언트는 기존 `.bg-hero-trending`을 재사용한다.
- 시계와 코인 아이콘은 **이모지가 아니라 SVG 컴포넌트**를 쓴다. 시계는 `currentColor`라서 노란 배경에는 `text-brand-black`, 보라 배경에는 `text-primary-foreground`를 준다. 시안은 `.superpowers/brainstorm/*/content/home-hero-v3.html`(icons-bundle 워크트리)에 있다.
- 타이머는 서버 `endsAt`(ISO, +09:00) 기준으로 센다. SSR에서는 `--:--:--`를 렌더하고 클라이언트 마운트 후에 채운다(hydration 불일치 방지). 0이 되면 오늘 게임을 다시 조회한다.
- 카드 비율은 **오늘 표**(`todayACount`/`todayBCount`)다. 카드에 `오늘 기준`을 표시한다.
- 문구(정확히 이대로 쓴다):
  - 배지: `오늘 자정 마감`
  - 투표 전, 합계 0: `아직 아무도 안 골랐어요. 첫 표의 주인공이 되어보세요`
  - 투표 전, 차이 ≤ 10%p: `지금 {A%} : {B%} 초박빙! 당신의 한 표로 뒤집혀요`
  - 투표 전, 차이 > 10%p: `지금 {앞선 선택지}가 {앞선%}%로 앞서는 중! 뒤집을 수 있을까요?`
  - 투표 후, 내 쪽이 앞섬: `{내 선택지}파가 앞서고 있어요! 자정에 최종 결과 공개`
  - 투표 후, 내 쪽이 밀림: `{내 선택지}파가 밀리고 있어요! 자정 전에 친구를 불러보세요`
  - 투표 후, 동률: `지금 완벽한 동률! 자정에 최종 결과 공개`
  - 보상 칩: 비로그인 `로그인하고 투표하면 +3P` / 로그인·미참여 `투표하면 +3P` / 방금 받음 `+3P 받았어요 · MBTI별 결과 보기 ›` / 이미 참여 `오늘 참여 완료 · MBTI별 결과 보기 ›`
  - 어제 띠: 결과 `{optionA} {A%} : {B%} {optionB} · {승리 선택지}파 승리!` (TIE면 `{optionA} {A%} : {B%} {optionB} · 무승부!`), 내 결과 승리 `이긴 편이라 +5P 받았어요` / 패배 `아쉽! 오늘 다시 도전` / TIE 참여 `완벽한 밸런스! 전원 +10P`, 링크 `결과 ›`
- 퍼센트는 `Math.round(x / (a + b) * 100)`, 합계 0이면 0 : 0.
- 응답 필드명은 서버 계약 그대로다(`aCount`, `todayACount` 등). `my`·`authorBlockedByMe`·`yesterday`는 null이거나 아예 없을 수 있다 → 둘 다 "없음"으로 처리한다.
- 차단한 작성자의 오늘 게임이면(`authorBlockedByMe === true`) 큰 카드 대신 기존 trending 히어로를 보여 준다.
- 화면 코드를 바꾸면 `docs/screens/SCR-*.md`도 같이 갱신한다(AGENTS.md §0~4).
- 커밋: Conventional Commits(AGENTS.md §9).
- 검증 명령: `pnpm --filter valanse-web lint`, `pnpm --filter valanse-web exec tsc --noEmit`, `pnpm --filter valanse-web build` (CMS는 `valanse-cms`).

## Review Focus

1. **자정을 넘김** (홈을 켜 둔 채 00:00) → 타이머가 `00:00:00`에서 멈추지 않고 새 게임을 다시 조회해 바뀐다. 담당: Task W3 `useCountdown` 만료 콜백 + Task W6 재조회. 스토리 `TodayBalanceCard/AlmostMidnight`로 확인
2. **비로그인이 카드에서 선택지를 누름** → 로그인으로 이동하고, 돌아오면 `/poll/{id}`에서 자동 투표된다(기존 pending vote 흐름). 담당: Task W4 (`useVoteAction` 재사용, `detailHref=/poll/{id}`)
3. **오늘 게임이 없음**(204) → 홈은 기존 trending 히어로로 대체되고 오류가 나지 않는다. 담당: Task W1 `serverGetJson` 204 처리 + Task W6 분기
4. **투표 취소**(같은 쪽 재클릭) → 강조가 풀리고, 비율은 응답의 오늘 표로 갱신되며, 보상 칩은 `오늘 참여 완료`로 남는다. 담당: Task W4 스토리 `VotedThenCancelled`
5. **지난 날짜의 게임이 삭제됨**(`voteId` null) → `/today/[date]`는 스냅샷으로 결과를 보여 주고 상세 링크만 없다. 담당: Task W7

---

### Task W1: 타입과 API 클라이언트

**Files:**
- Create: `apps/web/src/types/dailyVote.ts`, `apps/web/src/api/dailyVote.ts`
- Modify: `apps/web/src/api/instance/serverFetch.ts` (204 → `{ status: 'not-found' }`), `apps/web/src/api/pages/valanse/listServer.ts` (서버 조회 함수 3개), `apps/web/src/api/votes.ts` (`VoteResponse.daily?`), `apps/web/src/types/_shared/pointHistory.ts` (`'DAILY_VOTE' | 'DAILY_WIN' | 'DAILY_TIE'`)

**Interfaces:**
- Produces:
  - `type DailyVoteOption = { id: number; label: 'A' | 'B'; content: string }`
  - `type DailyVoteMy = { firstOptionId: number | null; currentOptionId: number | null; participationPoint: number }`
  - `type DailyVoteSummary = { date: string; voteId: number | null; question: string; optionA: string; optionB: string; aCount: number | null; bCount: number | null; winner: 'A' | 'B' | 'TIE' | 'NONE' | null; myBonusPoint?: number | null }`
  - `type DailyVoteToday = { date: string; endsAt: string; voteId: number; question: string; options: DailyVoteOption[]; todayACount: number; todayBCount: number; authorId?: number | null; authorBlockedByMe?: boolean | null; my?: DailyVoteMy | null; yesterday?: DailyVoteSummary | null }`
  - `type DailyVoteList = { items: DailyVoteSummary[]; nextCursor: string | null }`
  - `type DailyVoteStatus = { reward: { point: number; alreadyRewarded: boolean }; todayTally: { aCount: number; bCount: number } }` (서버 `VoteCancleResponseDto.daily`)
  - `fetchDailyToday(): Promise<DailyVoteToday | null>` (authApi, 204 → null), `fetchDailyVotes(cursor?: string, size = 20): Promise<DailyVoteList>` (publicApi)
  - `fetchDailyTodayForServer(): Promise<DailyVoteToday | null | undefined>` (null = 오늘 없음, undefined = 조회 실패), `fetchDailyVotesForServer(cursor?: string)`, `fetchDailyVoteByDateForServer(date: string): Promise<DailyVoteSummary | null>`

- [ ] **Step 1:** 타입과 함수를 작성한다. `DailyVoteStatus.todayTally`의 JSON 키는 서버 `DailyVoteTally`(`aCount`/`bCount`)다. 서버 브랜치에서 `DailyVoteTally`의 직렬화 키를 확인하고 실제 키(`aCount` 또는 `acount`)에 맞춘다. 다르면 보고한다.
- [ ] **Step 2: 검증** — `pnpm --filter valanse-web exec tsc --noEmit` → 오류 0, `pnpm --filter valanse-web lint` → 새 경고 0
- [ ] **Step 3: 커밋** — `feat(web): 오늘의 밸런스 API 타입과 클라이언트 추가`

### Task W2: SVG 아이콘

**Files:**
- Create: `apps/web/src/components/_shared/icons/alarmClockIcon.tsx`, `apps/web/src/components/_shared/icons/pointCoinIcon.tsx`, `apps/web/src/components/_shared/icons/icons.stories.tsx`

**Interfaces:**
- Produces: `AlarmClockIcon({ className?, size = 14 }: { className?: string; size?: number })`(stroke `currentColor`, viewBox 24, 시안의 자명종 path 그대로), `PointCoinIcon({ className?, size = 14 })`(fill은 `fill-brand-yellow-300`·`stroke-brand-yellow-500` 같은 토큰 클래스. 해당 토큰이 없으면 가장 가까운 brand 노랑 토큰을 쓰고 보고). 둘 다 `aria-hidden`.

- [ ] **Step 1:** 컴포넌트와 스토리(노랑 배경·보라 배경·흰 배경 각 1개)를 작성한다.
- [ ] **Step 2: 검증** — tsc, lint 통과. `pnpm --filter valanse-web storybook`을 띄워 claude-in-chrome으로 스토리를 열고 스크린샷으로 확인한다.
- [ ] **Step 3: 커밋** — `feat(web): 자명종·포인트 코인 SVG 아이콘 추가`

### Task W3: 자정 카운트다운 훅

**Files:**
- Create: `apps/web/src/hooks/utils/useCountdown.ts`

**Interfaces:**
- Produces: `useCountdown(endsAt: string | undefined, onExpire?: () => void): string | null`. 마운트 전이나 `endsAt`가 없으면 null(호출부가 `--:--:--` 표시). 1초 간격 `HH:MM:SS`. 0이 되면 `onExpire`를 **한 번만** 호출하고 `00:00:00`을 반환한다. `endsAt`가 바뀌면 다시 센다.

- [ ] **Step 1:** 구현한다. `Date.parse(endsAt) - Date.now()`로 남은 시간을 계산한다(기기 시간대와 무관).
- [ ] **Step 2: 검증** — tsc, lint. 동작은 Task W4 스토리 `AlmostMidnight`(endsAt = 지금+5초)로 확인한다.
- [ ] **Step 3: 커밋** — `feat(web): 자정 카운트다운 훅 추가`

### Task W4: 오늘의 밸런스 카드

**Files:**
- Create: `apps/web/src/components/pages/main/todayBalanceCard.tsx`, `apps/web/src/components/pages/main/todayBalanceCopy.ts`, `apps/web/src/components/pages/main/todayBalanceCard.stories.tsx`

**Interfaces:**
- Consumes: W1 타입, W2 아이콘, W3 훅, 기존 `useVoteAction`
- Produces:
  - `todayBalanceCopy.ts`: `percent(a: number, b: number): [number, number]`, `beforeVoteMessage(t: DailyVoteToday): string`, `afterVoteMessage(t: DailyVoteToday, myOptionId: number): string`, `rewardChip(state: 'guest' | 'notParticipated' | 'justRewarded' | 'participated'): string`. 문구는 Global Constraints 그대로다.
  - `TodayBalanceCard({ data, isLoggedIn, onExpire }: { data: DailyVoteToday; isLoggedIn: boolean; onExpire?: () => void })`

**동작:**
- 상단: 노란 배지(`AlarmClockIcon` + `오늘 자정 마감`), 오른쪽 타이머 칩(`AlarmClockIcon` + `HH:MM:SS`)
- 질문(`question`), 두 선택지 버튼(기존 `HeroOptionButton`과 같은 스타일), 비율 막대, 메시지, `오늘 기준`, 보상 칩(`PointCoinIcon`)
- 선택 상태: `my.currentOptionId`로 시작한다. 투표 응답을 받으면 `res.voted ? optionId : null`로 바꾼다.
- 오늘 표: `res.daily?.todayTally`가 있으면 그 값으로 갱신한다.
- 보상 상태: 비로그인 → guest. 응답 `daily.reward.point > 0` → justRewarded. `daily.reward.alreadyRewarded` 또는 `my`가 있음 → participated. 그 외 → notParticipated.
- 칩의 `MBTI별 결과 보기 ›`는 `/poll/{voteId}` 링크다.
- `useVoteAction({ voteId, detailHref: '/poll/{voteId}', analytics: { source: 'home' } })`

- [ ] **Step 1:** 카피 함수를 먼저 작성한다.
- [ ] **Step 2:** 카드를 작성한다.
- [ ] **Step 3:** 스토리를 작성한다: `Guest`, `NoVotesYet`(0:0), `CloseRace`(51:49), `Leading`(70:30), `JustVoted`(reward 3), `AlreadyParticipated`, `VotedThenCancelled`, `AlmostMidnight`(endsAt=now+5s, onExpire는 action)
- [ ] **Step 4: 검증** — tsc, lint, Storybook에서 각 스토리를 claude-in-chrome으로 열어 문구·아이콘·타이머(AlmostMidnight가 00:00:00에서 멈추고 onExpire 1회)를 확인한다.
- [ ] **Step 5: 커밋** — `feat(web): 오늘의 밸런스 카드 추가`

### Task W5: 어제의 결과 띠

**Files:**
- Create: `apps/web/src/components/pages/main/yesterdayResultStrip.tsx`, `apps/web/src/components/pages/main/yesterdayResultStrip.stories.tsx`
- Modify: `apps/web/src/components/pages/main/todayBalanceCopy.ts` (`yesterdayResultLine(s)`, `yesterdayMyLine(s): string | null`)

**Interfaces:**
- Produces: `YesterdayResultStrip({ summary }: { summary: DailyVoteSummary })`. `winner`가 null이거나 `NONE`이면 아무것도 렌더하지 않는다(null). 내 결과 줄: `myBonusPoint === 5` → 승리, `=== 10` → TIE, `=== 0` → 패배, 없음 → 줄 생략. `결과 ›`는 `/today/{date}` 링크다.

- [ ] **Step 1:** 구현하고 스토리를 작성한다: `WinnerA_Won`, `WinnerB_Lost`, `Tie`, `NotParticipated`, `Unsettled`(아무것도 안 보임)
- [ ] **Step 2: 검증** — tsc, lint, Storybook 확인
- [ ] **Step 3: 커밋** — `feat(web): 어제의 결과 띠 추가`

### Task W6: 홈 연결

**Files:**
- Modify: `apps/web/src/app/(public)/page.tsx`, `apps/web/src/components/pages/main/mainPage.tsx`
- Modify: `docs/screens/SCR-HOME-001_home.md` (레이아웃·렌더링·API 표·최종 수정일 2026-11-26)

**동작:**
- `page.tsx`: 기존 두 조회에 `fetchDailyTodayForServer()`를 추가하고 `initialDaily`(undefined = 실패, null = 없음)로 넘긴다.
- `MainPage`: `daily` 상태를 둔다. 토큰이 있으면 마운트 후 `fetchDailyToday()`로 다시 조회해 `my`·`authorBlockedByMe`를 채운다. SSR이 실패했으면(undefined) 클라이언트에서 조회한다.
- 맨 위 섹션:
  - `daily && daily.authorBlockedByMe !== true` → 섹션 제목 `오늘의 밸런스`(더보기 `/today`), `TodayBalanceCard` + `YesterdayResultStrip`(있으면)
  - 아니면 → 기존 `뜨고 있는 밸런스` 히어로 그대로
- 오늘의 밸런스가 보일 때 "뜨고 있는 밸런스"는 그 아래 **작은 카드**로 내린다(기존 `BalanseVoteCard` 재사용, trending 1위가 오늘 게임과 같으면 2위). 
- `onExpire` → `fetchDailyToday()`(비로그인이면 publicApi 경로와 같은 함수) 재조회 후 교체.
- PC(`lg:`) 2단 그리드는 왼쪽 칸에 오늘의 밸런스를 넣고 카테고리 칸은 그대로 둔다.

- [ ] **Step 1:** 구현한다.
- [ ] **Step 2:** `SCR-HOME-001`을 갱신한다(usecase-sync 규칙).
- [ ] **Step 3: 검증** — tsc, lint, `pnpm --filter valanse-web build` 성공. 로컬 `pnpm dev:web`(3000)에서 claude-in-chrome으로 홈을 열어, 서버가 dev에 아직 없으면 204/오류 경로에서 기존 히어로로 대체되는지 확인한다.
- [ ] **Step 4: 커밋** — `feat(web): 홈에 오늘의 밸런스 카드와 어제의 결과 연결`

### Task W7: 모아보기 페이지와 sitemap

**Files:**
- Create: `apps/web/src/app/(public)/today/page.tsx`, `apps/web/src/app/(public)/today/[date]/page.tsx`, `apps/web/src/components/pages/today/todayListPage.tsx`, `apps/web/src/components/pages/today/todayDetailPage.tsx`
- Create: `docs/screens/SCR-TODAY-001_today.md` (`_TEMPLATE.md` 형식)
- Modify: `apps/web/src/app/sitemap.ts` (`/today` 1개 + 지난 날짜 `/today/{date}`, `changeFrequency: 'never'` 아닌 `'monthly'`, priority 0.6), `docs/screens/README.md` 목록

**동작:**
- `/today`: ISR `revalidate = 300`, SSR 첫 페이지(`fetchDailyVotesForServer()`), 더보기는 `nextCursor`로 클라이언트 조회. 항목: 날짜(`11월 25일 (화)`), 질문, `A% : B%`, 승리 선택지 강조
- `/today/[date]`: ISR `revalidate = 3600`, `fetchDailyVoteByDateForServer`가 null이면 `notFound()`. 결과 막대, 승리 표시, `voteId`가 있으면 `게임 보러 가기 ›` → `/poll/{voteId}`. metadata title `{question} — {M월 D일} 오늘의 밸런스 결과`, canonical `/today/{date}`
- 빈 목록 → `EmptyState` `아직 지난 오늘의 밸런스가 없어요`

- [ ] **Step 1:** 구현한다.
- [ ] **Step 2:** 화면 명세를 작성한다.
- [ ] **Step 3: 검증** — tsc, lint, build 성공. 로컬에서 `/today`가 오류 없이 렌더(서버 미배포면 빈 상태)되는지 claude-in-chrome으로 확인한다.
- [ ] **Step 4: 커밋** — `feat(web): 오늘의 밸런스 모아보기 페이지와 sitemap 추가`

### Task C1: CMS 오늘의 게임 화면

**Files:**
- Create: `apps/cms/src/types/dailyVote.ts`, `apps/cms/src/lib/dailyVotes.ts`, `apps/cms/src/app/(auth)/daily-votes/page.tsx`, `apps/cms/src/components/daily-votes/ReserveModal.tsx`
- Modify: `apps/cms/src/app/(auth)/layout.tsx` (메뉴 `{ href: '/daily-votes', label: '오늘의 게임' }`를 `투표 관리` 다음에)

**Interfaces:**
- Consumes: 서버 Task 10 — `GET /admin/daily-votes?from&to` → `DailyVoteAdminItem[] { date, voteId, question, source: 'RESERVED' | 'AUTO', settled, aCount, bCount }`, `PUT /admin/daily-votes/{date}` `{ voteId }`, `DELETE /admin/daily-votes/{date}`
- Produces: `fetchAdminDailyVotes(from: string, to: string)`, `reserveDailyVote(date: string, voteId: number)`, `cancelDailyVote(date: string)`

**동작:**
- 기간: 오늘 기준 앞 14일 ~ 뒤 14일. 날짜마다 한 줄을 그리고, 응답에 없는 날짜는 빈 줄로 둔다.
- 줄: 날짜(요일), 질문, 출처 배지(`예약`/`자동`), 상태(`노출 중` = 오늘, `정산 완료 A:B` = 지난 정산), 동작(내일 이후만 `예약하기`/`변경`/`취소`)
- 빈 미래 날짜: `— 자동 예정 (23:30 선정)`
- `ReserveModal`: 게임 id 입력 → 기존 `GET /votes/{id}`로 미리보기(제목, 선택지 수) → 선택지가 2개가 아니면 저장 비활성화와 안내 `선택지가 2개인 게임만 예약할 수 있어요`. 서버 오류 본문의 키는 `error`다(GlobalExceptionHandler). 기존 titles 페이지처럼 `error ?? message`로 표시한다. `aCount`/`bCount`는 정산 전 null이다.
- 스타일은 기존 CMS 페이지(titles)와 맞춘다.

- [ ] **Step 1:** 구현한다.
- [ ] **Step 2: 검증** — `pnpm --filter valanse-cms lint`, `pnpm --filter valanse-cms exec tsc --noEmit`, `pnpm --filter valanse-cms build` 성공
- [ ] **Step 3: 커밋** — `feat(cms): 오늘의 게임 예약 화면 추가`
