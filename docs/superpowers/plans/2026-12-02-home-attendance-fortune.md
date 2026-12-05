# 홈 출석 시트와 MBTI 운세 카드 — 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 홈에서 미출석 회원에게 출석 시트를 띄우고, 오늘의 밸런스 아래에 MBTI 운세 카드(행운의 선택 포함)를 둔다.
**Architecture:** 웹만 수정. 출석은 기존 `api/attendance.ts`·`attendanceCopy.ts`·`useAttendedToday`를 재사용한다. 운세는 웹 상수 문구 풀에서 (MBTI·KST 날짜) 해시로 고른다.
**Tech Stack:** Next.js, TypeScript, Tailwind 토큰, Radix Sheet(`components/ui/sheet.tsx`), Storybook
**Spec:** `docs/superpowers/specs/2026-12-02-home-attendance-fortune-design.md`
**작업 브랜치:** `feat/home-attendance-fortune` (origin/main f5892f7 기준), PR base `main`.

## Global Constraints
- 토큰만(`[#HEX]` 금지), 이모지 대신 SVG(`components/_shared/icons/`).
- 날짜는 KST: `kstTodayString()` (`components/pages/today/todayDate.ts`).
- SSR/첫 렌더에는 로그인·시간·storage 의존 내용을 그리지 않는다(마운트 후).
- 시트는 하루 1회: `localStorage['attendanceSheetDismissed'] = <KST 날짜>`.
- 출석 보상 표시는 기존 규칙: 기본 포인트 = `reward.point − Σbonuses.point`, 0P 항목 숨김(`attendanceCopy.ts`의 함수 재사용).
- 운세 선택: FNV-1a 32bit 해시, `hash(mbti + ":" + date) % 30`, 행운 선택 `hash(mbti + ":" + date + ":luck") % 2`.
- 문구: `fortunes.ts`의 `Record<Mbti, readonly string[]>`, MBTI당 정확히 30개(테스트 대신 타입·스토리·빌드 시 개수 확인 스크립트로 검증).
- 화면 명세: `SCR-HOME-001` 갱신.
- 검증: web `tsc --noEmit` 0, `lint` 새 경고 없음, `build` 성공, Storybook·브라우저 확인.

## Review Focus
1. 시트가 하루에 두 번 뜬다(닫은 뒤 홈 재방문) → 안 떠야 함. 담당 T1
2. 시트에서 출석 후 헤더 점이 그대로 → 사라져야 함(`markAttendedToday`). 담당 T1
3. 홈 진입 직후 시트가 오늘의 밸런스 카드를 가림 → 0.8초 지연, 카드 첫인상 유지. 담당 T1
4. 같은 MBTI·같은 날 새로고침마다 운세가 바뀜 → 고정. 담당 T2
5. 프로필 로딩 전/비로그인 → 운세 카드가 깨지지 않고 로그인 유도. 담당 T2

---

### Task T1: 홈 출석 시트
**Files:** Create `apps/web/src/components/pages/main/attendanceSheet.tsx`, `attendanceSheet.stories.tsx`; Modify `apps/web/src/components/pages/main/mainPage.tsx`, `docs/screens/SCR-HOME-001_home.md`
**Interfaces:** `AttendanceSheet({ isLoggedIn, attendedToday }: { isLoggedIn: boolean; attendedToday: boolean | null })` — `attendedToday === false`이고 오늘 미해제면 0.8초 뒤 연다. 출석 성공 시 `markAttendedToday`, 1.5초 뒤 닫힘.
- 스토리: `NotYet`(연속 6, 보너스 안내), `JustAttendedWithBonus`, `ZeroStreak`
- [ ] 구현 → tsc·lint·build → Storybook·브라우저 → 커밋 `feat(web): 홈 진입 시 출석 체크 시트 표시`

### Task T2: MBTI 운세 카드
**Files:** Create `apps/web/src/constants/fortunes.ts` (문구 — 별도 작성분을 받아 넣음), `apps/web/src/components/pages/main/fortuneCard.tsx`, `fortuneCopy.ts`(해시·선택 함수), `fortuneCard.stories.tsx`; Modify `mainPage.tsx`, `SCR-HOME-001`
**Interfaces:** `fnv1a(s: string): number`, `pickFortune(mbti: Mbti, date: string): string`, `pickLuckyLabel(mbti: Mbti, date: string): 'A' | 'B'`, `FortuneCard({ mbti, isLoggedIn, daily })` (`daily: DailyVoteToday | null`)
- 행운 선택 클릭 → 오늘의 밸런스 카드로 스크롤(`id="today-balance"` 앵커 추가)
- 스토리: `Collapsed`, `Opened`, `Guest`, `NoDaily`
- [ ] 구현 → tsc·lint·build → Storybook → 커밋 `feat(web): 홈에 MBTI 오늘의 운세 카드 추가`
