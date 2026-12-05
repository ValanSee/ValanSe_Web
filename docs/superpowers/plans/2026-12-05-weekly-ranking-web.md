# 주간 포인트 랭킹 — 웹 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/ranking` 페이지, 홈 랭킹 카드, 마이페이지 메뉴를 서버 랭킹 API에 연결한다.
**Architecture:** `/ranking`은 `(public)` 페이지(ISR 60초, 비로그인 SSR) + 로그인 시 마운트 후 재조회로 내 순위. 홈 카드는 마운트 후 조회.
**Spec:** `docs/superpowers/specs/2026-12-05-weekly-ranking-design.md` · **Server contract:** 서버 계획 Task 4
**작업 브랜치:** `docs/weekly-ranking-spec`에서 `feat/weekly-ranking-web`, PR base `main`.

## Global Constraints
- 토큰만, 이모지 금지(SVG, 순위 1~3은 메달 대신 숫자 배지 + `bg-brand-yellow-300` 등 토큰 색).
- 문구: 제목 `이번 주 랭킹`, 기간 `{M/D}~{M/D} · {N}일 남음`(endsAt 기준, 마지막 날은 `오늘 마감`), 내 순위 `나 {rank}위 · {points}P`, 순위 없음 `이번 주 포인트를 모으면 순위에 올라요`, 지난주 `지난주 1·2·3위`.
- 칭호 `null`이면 숨김. 닉네임 길면 말줄임.
- 화면 명세: `SCR-RANKING-001` 신규, `SCR-HOME-001`·`SCR-MY-001` 갱신. 검증: tsc 0, lint 새 경고 없음, build, Storybook/브라우저.

## Review Focus
1. 비로그인 → 내 순위 영역 대신 로그인 유도, SSR과 첫 렌더 일치. 담당 W2
2. 로그인·0P → `rank: null` 문구. 담당 W2
3. 20위 밖 내 순위가 목록 아래 고정. 담당 W2
4. 지난주 정산 전(winners 빈 배열) → 영역 숨김. 담당 W2
5. 홈 카드가 홈 첫인상(오늘의 밸런스·운세·출석 시트) 순서를 해치지 않음. 담당 W3

---

### Task W1: 타입·API
`types/ranking.ts`, `api/ranking.ts`(`fetchWeeklyRanking()` 토큰 있으면 authApi 아니면 publicApi, `fetchLastWeekWinners()`), `listServer.ts`에 SSR 함수 2개 → 커밋 `feat(web): 주간 랭킹 API 타입과 클라이언트 추가`

### Task W2: `/ranking` 페이지
`app/(public)/ranking/page.tsx`(ISR 60, metadata, canonical), `components/pages/ranking/*`(목록, 내 순위 고정 바, 지난주 1·2·3위), 스토리, `SCR-RANKING-001` + README → 커밋 `feat(web): 주간 랭킹 페이지 추가`

### Task W3: 홈 카드·마이페이지 메뉴
홈: 운세 카드 아래(또는 작은 trending 카드 아래) `이번 주 랭킹` 카드(1~3위 + 내 순위, 더보기 `/ranking`), 마운트 후 조회. 마이페이지 메뉴 `주간 랭킹`. sitemap에 `/ranking` → 커밋 `feat(web): 홈·마이페이지에 주간 랭킹 진입점 추가`
