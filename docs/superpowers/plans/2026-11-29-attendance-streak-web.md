# 출석 체크·연속 참여 — 웹 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 출석 페이지(`/attendance`, C안), 홈 헤더 출석 아이콘, 마이페이지 진입점, 오늘의 밸런스 카드의 연속 참여 표시를 서버 API에 연결한다.

**Architecture:** 출석 페이지는 `(auth)` 그룹의 클라이언트 페이지다. 홈은 `(public)` ISR을 유지하고, 출석 여부는 로그인 사용자만 마운트 후 한 번 조회해 그날 `sessionStorage`에 캐시한다. 연속 참여는 `GET /daily-votes/today`의 `myStreak`와 투표 응답 `daily.streak`로 카드에 표시한다.

**Tech Stack:** Next.js(App Router), TypeScript, Tailwind 토큰, axios, Storybook

**Spec:** `docs/superpowers/specs/2026-11-29-attendance-streak-design.md`
**Server contract:** `docs/superpowers/plans/2026-11-29-attendance-streak-server.md` Task 5·6

**작업 브랜치:** `docs/attendance-streak-spec`에서 `feat/attendance-streak-web` 생성. PR base `main`.

## Global Constraints

- 디자인 토큰만 쓴다(`[#HEX]` 금지). 아이콘은 이모지 대신 SVG(`components/_shared/icons/`): 불꽃, 도장(체크), 달력.
- 시안 C안: 상단 보라 카드(`bg-hero-trending` 계열) "지금 연속 출석 N일째" + 다음 보상까지 진행 막대 + 보상 안내 `1일 +1P · 7일 +5P · 한 달 +20P` + 버튼 `출석하기 +1P`(출석 후 `오늘 출석 완료`), 아래 최근 14일 달력(출석 도장, 빠진 날 점선, 오늘 강조, 다음 보너스 날에 `+5`), 맨 아래 `오늘의 밸런스도 하고 가기 ›` + `N일 연속`.
- 출석 응답 보상 표시: `+{point}P 출석 완료`, 보너스가 있으면 `7일 연속 보너스 +5P`, `한 달 개근 +20P`.
- 연속 참여 카드 문구: `{N}일 연속 · 다음 보상까지 {M}일` (next가 null이면 `{N}일 연속`). 0이면 표시하지 않는다. 달성 칩: `{N}일 연속 달성 +{P}P` (+ 칭호가 있으면 ` · 칭호 「{이름}」 획득`).
- 홈 출석 점: 로그인 사용자, 마운트 후에만. `sessionStorage` 키 `attendance:{yyyy-MM-dd KST}` = `'1'`이면 출석 완료로 보고 조회 생략.
- 화면 명세 동기화: `SCR-ATTENDANCE-001` 신규, `SCR-HOME-001`·`SCR-MY-001` 갱신.
- 검증: `pnpm --filter valanse-web exec tsc --noEmit`, `pnpm --filter valanse-web lint`(새 경고 없음), `pnpm --filter valanse-web build`, Storybook/브라우저 확인.

## Review Focus

1. **출석 버튼 연타** → 요청 1회만 진행(버튼 비활성), 응답은 멱등이라 두 번째도 같은 상태. 담당 W3
2. **자정 넘어 페이지를 켜 둔 채 출석** → 서버 날짜 기준 결과로 달력 갱신. 담당 W3 (응답의 days로 다시 그림)
3. **비로그인으로 `/attendance` 접근** → 기존 `(auth)` 가드로 로그인 유도. 담당 W3
4. **홈 출석 점 캐시가 어제 값** → 날짜 키라 자동 무효. 담당 W4
5. **오늘의 밸런스 투표로 7일 달성** → 카드에 달성 칩과 칭호 문구 즉시 표시. 담당 W5 스토리 `StreakReached7`

---

### Task W1: 타입과 API
**Files:** Create `apps/web/src/types/attendance.ts`, `apps/web/src/api/attendance.ts`; Modify `apps/web/src/types/dailyVote.ts` (`DailyVoteStreak`, `DailyVoteToday.myStreak?`, `DailyVoteStatus.streak?`), `apps/web/src/types/_shared/pointHistory.ts` (6개 타입)
**Interfaces (Produces):** `fetchAttendanceMe(from?: string, to?: string): Promise<AttendanceStatus>`, `postAttendance(): Promise<AttendanceStatus>` (authApi). 타입 필드는 서버 Task 5·6의 JSON 키 그대로(서버 DTO를 읽고 맞춘다).
- [ ] 구현 → tsc·lint → 커밋 `feat(web): 출석·연속 참여 API 타입과 클라이언트 추가`

### Task W2: SVG 아이콘
**Files:** Create `components/_shared/icons/flameIcon.tsx`, `stampIcon.tsx`, `calendarIcon.tsx` (+ 기존 `icons.stories.tsx`에 추가)
**Interfaces:** `({ className?, size = 14 })`, `currentColor`, `aria-hidden` — 기존 `alarmClockIcon`과 같은 형태
- [ ] 구현 → tsc·lint·Storybook 확인 → 커밋 `feat(web): 불꽃·도장·달력 SVG 아이콘 추가`

### Task W3: 출석 페이지
**Files:** Create `apps/web/src/app/(auth)/attendance/page.tsx`, `components/pages/attendance/attendancePage.tsx`, `attendanceHeroCard.tsx`, `attendanceCalendar.tsx`, `attendanceCopy.ts`, `*.stories.tsx`, `docs/screens/SCR-ATTENDANCE-001_attendance.md` (+ README 인덱스)
**Interfaces:** `AttendanceHeroCard({ status, onAttend, attending })`, `AttendanceCalendar({ days, today, nextBonusDay? })` (최근 14일, 날짜는 문자열 파트로 계산 — 시간대 이동 없음), 출석 성공 시 `sessionStorage` 키 갱신(W4와 같은 키)
- 스토리: `NotYet`, `Attended`, `JustGotWeekBonus`, `MonthPerfect`, `ZeroStreak`
- [ ] 구현 → tsc·lint·build → Storybook·브라우저 확인 → 화면 명세 → 커밋 `feat(web): 출석 체크 페이지 추가`

### Task W4: 홈 헤더 아이콘과 마이페이지 진입점
**Files:** Modify `components/pages/main/mainPage.tsx` (Header `trailing`에 달력 아이콘 링크 `/attendance`, 로그인 시에만, 미출석 점), `components/pages/my/myPage.tsx` (메뉴에 `{ href: '/attendance', label: '출석 체크' }`), Create `hooks/utils/useAttendedToday.ts`; Docs `SCR-HOME-001`, `SCR-MY-001`
**Interfaces:** `useAttendedToday(isLoggedIn: boolean): boolean | null` (null=모름, 캐시 키 Global Constraints)
- PC(`lg:`)에서는 헤더가 숨겨지므로 상단 GNB에도 같은 아이콘을 둘지 확인하고, GNB 컴포넌트가 있으면 거기에도 추가
- [ ] 구현 → tsc·lint·build → 브라우저 확인 → 커밋 `feat(web): 홈·마이페이지에 출석 체크 진입점 추가`

### Task W5: 오늘의 밸런스 카드 연속 표시
**Files:** Modify `components/pages/main/todayBalanceCard.tsx`, `todayBalanceCopy.ts`, `todayBalanceCard.stories.tsx`, `mainPage.tsx`(myStreak 전달)
**Interfaces:** 카드 props에 `streak?: DailyVoteStreak | null`. 투표 응답 `res.daily?.streak`가 오면 그 값으로 갱신하고 `rewarded`가 있으면 달성 칩 표시
- 스토리: `Streak5`, `StreakReached7`(칭호 포함), `NoStreak`
- [ ] 구현 → tsc·lint·build → Storybook 확인 → 커밋 `feat(web): 오늘의 밸런스 카드에 연속 참여 표시`
