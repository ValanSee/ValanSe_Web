# 공유 비교 (친구와 선택 비교) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 투표 후 공유에 내 선택(소수파/다수파)을 담고, `?from=A|B` 공유 링크로 들어온 사람에게 투표 후 친구와 같은지/다른지 보여 줘서 재공유로 이어지게 한다.

**Architecture:** 판정·문구 로직은 의존성 없는 순수 유틸(`utils/shareCompare.ts`)에 둔다. `PollCard`가 투표 결과(내 라벨·득표 수)를 부모에 올려 주고, `pollDetailPage`가 그 데이터로 내 선택 한 줄·비교 결과·공유 URL을 만든다. 서버 변경 없음.

**Tech Stack:** Next.js App Router(클라이언트 컴포넌트), TypeScript, Tailwind(디자인 토큰), GA4 `trackEvent`.

**Spec:** `docs/superpowers/specs/2026-12-13-share-compare-design.md`

## Global Constraints

- 웹(`apps/web`)만. 서버·`useVoteAction` 공용 훅은 수정하지 않는다
- 쿼리 이름 `from`, 값은 `A` 또는 `B`(대문자)만 유효. 그 외 값이나 해당 라벨 선택지가 없으면 무시
- canonical·SSR 메타데이터는 바꾸지 않는다(쿼리 없는 주소 유지)
- 친구의 선택은 받은 사람이 투표한 뒤(또는 이미 투표한 상태)에만 공개
- 참여자 5명 미만이면 소수파/다수파 표시 없음
- 문구는 아래 Task에 적힌 그대로. 이모지 금지. 디자인 토큰(AGENTS.md §8)·`.typo-*` 사용, `[#HEX]` 금지
- 웹에는 테스트 프레임워크가 없다(Node 20, vitest/jest 없음). 검증은 `pnpm lint`(기준 0 errors / 21 warnings, 추가 금지) + `pnpm exec tsc --noEmit` + 브라우저 확인(컨트롤러 담당)
- 페이지 코드 변경 시 `docs/screens/SCR-POLL-001_poll-detail.md` 같은 커밋에서 갱신(AGENTS.md §1)

## Review Focus

1. 받은 사람이 투표했다가 같은 선택지를 다시 눌러 취소 → 비교 결과가 사라지고 투표 전 안내로 돌아가야 한다 (Task 3)
2. 이미 투표한 회원/비회원이 `from` 링크로 들어옴 → 재조회로 `hasVoted`가 true가 되는 즉시 비교 결과가 보여야 한다 (Task 3)
3. A→B로 바꿔 투표 → 내 선택 한 줄·% ·공유 문구·`from` 값이 B 기준으로 바로 바뀌어야 한다(부모 데이터 갱신 누락 시 이전 값이 남음) (Task 2)
4. `from=C`, `from=a`, `from=`, `from=A&from=B` → 안내·비교 모두 표시하지 않음 (Task 1·3)
5. 비로그인 사용자가 `from` 링크에서 오늘 카드처럼 로그인으로 보내졌다 돌아와도 `from`이 유지돼야 한다 — `buildCurrentReturnPath`가 쿼리를 포함하는지 확인만 (Task 3)

---

### Task 1: 판정·문구 유틸과 이벤트 이름

**Files:**
- Create: `apps/web/src/utils/shareCompare.ts` (import 없음 — 순수 함수만)
- Modify: `apps/web/src/lib/analytics.ts` (`AnalyticsEventName`에 `'share_landing'`, `'share_compare'` 추가, 각각 한 줄 주석)

**Interfaces:**
- Produces:
  - `type PickLabel = 'A' | 'B'`
  - `parseFromLabel(raw: string | null, labels: string[]): PickLabel | null` — `raw`가 정확히 `'A'`/`'B'`이고 `labels`에 있으면 그 값, 아니면 null
  - `objectParticle(word: string): '을' | '를' | '을(를)'` — 마지막 글자가 한글이면 받침 유무로 을/를, 아니면 `'을(를)'`
  - `type PickStanding = 'minority' | 'majority' | 'half' | 'unknown'`
  - `getPickStanding(voteCount: number, total: number): { standing: PickStanding; percent: number }` — total < 5 이면 `unknown`; `voteCount*2 < total` 소수파, `>` 다수파, `=` 반반; percent = `Math.round(voteCount / total * 100)` (total 0이면 0)
  - `myPickLine(label: string, content: string, voteCount: number, total: number): string`
  - `mySharePickText(content: string, voteCount: number, total: number): string`
  - `compareMatch(from: PickLabel, mine: string | null): 'same' | 'diff' | null` — mine 이 null 이면 null
  - `withFromParam(url: string, label: string | null): string` — label 이 `'A'`/`'B'`면 `from` 쿼리 설정(기존 쿼리 보존, 잘못된 URL은 그대로 반환), 아니면 url 그대로

- [ ] **Step 1: 문구 고정값으로 구현**

`myPickLine` (L=라벨, C=선택지 내용, p=percent):
- minority: `나는 L C — p%만 고른 소수파`
- majority: `나는 L C — p%가 고른 다수파`
- half: `나는 L C — 반반으로 갈렸어요`
- unknown: `나는 L C`

`mySharePickText`:
- minority: `나는 C 골랐는데(소수파 p%) 너는?`
- majority: `나는 C 골랐는데(다수파 p%) 너는?`
- half: `나는 C 골랐는데(반반) 너는?`
- unknown: `나는 C 골랐는데 너는?`

- [ ] **Step 2: 검증**

Run (apps/web): `pnpm lint && pnpm exec tsc --noEmit`
Expected: 0 errors / 21 warnings, tsc 출력 없음.
보고서에 아래 입력의 기대값을 손으로 따라가 적는다: `getPickStanding(3,13)`→minority 23, `(10,13)`→majority 77, `(2,4)`→unknown 50, `(5,10)`→half 50, `(0,0)`→unknown 0; `objectParticle('짜장면')`→을, `('짬뽕')`→을, `('피자')`→를, `('PC')`→을(를); `parseFromLabel('a',['A','B'])`→null; `withFromParam('https://valanse.kr/poll/1','B')`→`https://valanse.kr/poll/1?from=B`.

- [ ] **Step 3: Commit** — `feat: 공유 비교 판정·문구 유틸`

---

### Task 2: 보내는 쪽 — 내 선택 한 줄과 선택 담은 공유

**Files:**
- Modify: `apps/web/src/components/pages/poll/pollCard.tsx` (`onVoteChange` 시그니처, 두 호출부: `useVoteAction` onVoted·pending vote 자동 제출)
- Modify: `apps/web/src/components/pages/poll/pollDetailPage.tsx` (부모 데이터 갱신, 내 선택 한 줄, 공유 데이터)
- Modify: `apps/web/src/components/_shared/shareButton.tsx` (`ShareData.analytics`에 `hasPick?: boolean`, `trackShare`에서 `has_pick` 파라미터로 전송)

**Interfaces:**
- Consumes: Task 1의 `myPickLine`, `mySharePickText`, `withFromParam`
- Produces:
  - `PollCard`의 `onVoteChange?: (result: VoteChangeResult) => void`, `pollCard.tsx`에서 export
  - `type VoteChangeResult = { voted: boolean; votedOptionId: number | null; totalVoteCount: number; optionCounts: { optionId: number; voteCount: number }[] }` — `applyVoteResponse` 이후 값(투표 취소면 `votedOptionId: null`)

- [ ] **Step 1: PollCard 가 투표 결과를 올려 주게 변경**

두 호출부 모두 응답을 반영한 뒤의 득표 수로 `VoteChangeResult`를 만든다(`localOptions` 갱신 결과와 같은 값이어야 함 — 갱신 로직을 순수 함수로 빼서 state 갱신과 결과 생성에 함께 쓰는 방식 권장).

- [ ] **Step 2: 상세 페이지 부모 데이터 갱신**

`onVoteChange`에서 `data`의 `hasVoted`, `votedOptionLabel`(optionId → `options[].label`), `options[].voteCount`, `totalVoteCount`를 갱신한다. `PollCard`의 `key`(synced/ssr)는 바꾸지 않는다 — 재마운트 금지.

- [ ] **Step 3: 내 선택 한 줄 + 공유**

- `data.hasVoted && data.votedOptionLabel`이면 공유 버튼 바로 위에 `myPickLine(...)` 한 줄(`typo-*`, 가운데 정렬 등 배치는 구현자 판단).
- 결과 아래 공유 버튼(`location: 'post_vote'`)과 헤더 공유 버튼 모두: 투표한 상태면 `url = withFromParam(canonicalUrl, votedOptionLabel)`, `text = mySharePickText(...)`, `analytics.hasPick = true`; 미투표면 기존 `shareData` 그대로 + `hasPick: false`.
- `withShareUtm`은 `shareLink` 안에서 그대로 적용되므로 `from`은 그 전에 붙는다.

- [ ] **Step 4: 검증** — `pnpm lint && pnpm exec tsc --noEmit` (0 errors / 21 warnings)

- [ ] **Step 5: Commit** — `feat: 투표 후 내 선택을 담아 공유`

---

### Task 3: 받는 쪽 — 안내·비교·이벤트, 화면 명세

**Files:**
- Create: `apps/web/src/components/pages/poll/friendCompare.tsx`
- Modify: `apps/web/src/components/pages/poll/pollDetailPage.tsx`
- Modify: `docs/screens/SCR-POLL-001_poll-detail.md`

**Interfaces:**
- Consumes: Task 1의 `parseFromLabel`, `compareMatch`, `objectParticle`, `PickLabel`; Task 2의 갱신된 `data.hasVoted`/`votedOptionLabel`
- Produces: `FriendCompare({ from, myLabel, hasVoted, options }: { from: PickLabel; myLabel: string | null; hasVoted: boolean; options: { label: string; content: string }[] })`

- [ ] **Step 1: `from` 읽기**

`pollDetailPage`의 기존 `searchParams`에서 `from = parseFromLabel(searchParams.get('from'), data.options.map(o => o.label))`. 여러 개면 `get`이 첫 값을 주므로 별도 처리 없음(Review Focus 4의 `from=A&from=B`는 A로 처리돼도 허용).

- [ ] **Step 2: `FriendCompare` 문구**

- 투표 전(`!hasVoted`): `친구가 이 질문에 답했어요. 골라 보면 친구 선택을 알려 드려요` — `PollCard` 바로 위에 렌더(내 판단: 카드 내부를 건드리지 않기 위해)
- 투표 후, same: 제목 `친구와 같은 선택이에요`, 본문 `친구도 L C{을/를} 골랐어요`
- 투표 후, diff: 제목 `친구와 다른 선택이에요`, 본문 `친구는 L C{을/를} 골랐어요` (L·C = 친구 라벨·내용, 조사는 `objectParticle(C)`)
- 투표 후 비교 블록은 내 선택 한 줄(Task 2) 바로 위에 둔다. 공유 버튼은 Task 2 것을 그대로 쓴다(고리 연결).
- `from`이 null이면 아무것도 렌더하지 않는다.

- [ ] **Step 3: 이벤트**

- `share_landing`: `from`이 유효할 때 마운트당 1번 (`vote_id`, `from`). `useRef` 가드.
- `share_compare`: `from`이 유효하고 사용자가 이 페이지에서 투표해 `voted: true`가 된 순간 (`vote_id`, `match`). 이미 투표한 상태로 들어온 경우·취소는 보내지 않는다. `onVoteChange` 안에서 보낸다.

- [ ] **Step 4: 화면 명세**

`SCR-POLL-001`에 `from` 쿼리, 투표 전 안내·비교 문구, 내 선택 한 줄, GA 이벤트(`share_landing`, `share_compare`, `share.has_pick`)를 추가하고 최종 수정일 2026-12-13.

- [ ] **Step 5: 검증** — `pnpm lint && pnpm exec tsc --noEmit`. `buildCurrentReturnPath`가 `from`을 포함한 쿼리를 보존하는지 코드로 확인해 보고서에 적는다.

- [ ] **Step 6: Commit** — `feat: 공유 링크로 들어오면 친구 선택과 비교`

---

### Task 4: 마무리 (컨트롤러)

- [ ] 브라우저 확인(로컬 3000 → dev API, 비로그인): ① 투표 → 내 선택 한 줄·% 확인 → 공유 링크 복사해 `from` 확인 ② 새 프로필(익명 ID 없음)로 `?from=A` 진입 → 안내 → 투표 → same/diff 문구 → 취소 시 안내 복귀 ③ A→B 재투표 시 문구 갱신 ④ `from=C` 무시. dev 투표는 모두 취소해 원복
- [ ] 웹 최종 리뷰 → push → main PR → 사용자 승인 후 머지
- [ ] 사용자 작업 안내: GA 맞춤 측정기준 `has_pick`·`match`·`from` 등록
