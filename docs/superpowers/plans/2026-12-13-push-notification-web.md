# 앱 푸시 알림 — 웹 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 앱에서 받은 토큰을 서버에 등록하고, 권한 안내 바텀시트 2종과 공개 알림 설정 페이지를 만든다.
**Architecture:** `lib/push/`에 브리지(앱 이벤트 수신·요청 전송)와 서버 API를 두고, 앱 루트의 `PushRegistrar`가 토큰 등록·로그인 상태 변화를 처리한다. 모든 UI는 `window.__NATIVE_PUSH__`일 때만 보인다.
**Spec:** `docs/superpowers/specs/2026-12-13-push-notification-design.md` · **Server contract:** 서버 계획 Task 2 · **Bridge contract:** 앱 계획 Global Constraints
**작업 브랜치:** `docs/push-notification-spec`에서 `feat/push-notification-web`, PR base `main`.

## Global Constraints
- `__NATIVE_PUSH__`가 없으면(웹 브라우저, 구버전 앱) 알림 관련 UI·호출 모두 없음. `MIN_SUPPORTED_APP_VERSION`(23)은 바꾸지 않는다.
- 토큰은 `localStorage['valanse:push-token']`에 보관(설정 API 호출용).
- 등록 호출 시점: 앱 `token` 이벤트 수신 시, 로그인 직후. 해제(`DELETE /push/devices/member`) 시점: `authSlice`의 `logout` 액션이 디스패치될 때(직접 로그아웃 `authThunks`와 갱신 실패 `authApi` 3곳 모두 이 액션을 거친다) — 리스너 미들웨어나 store 구독으로 한 곳에서 처리. **해제 호출은 Authorization 헤더 없이(publicApi) 보낸다**: 서버 JwtTokenFilter가 만료된 access token을 401로 끊기 때문(서버 Ruling R11). W2 테스트 `해제_호출에는_Authorization_헤더가_없다`.
- 매일 알림 안내 바텀시트 문구: 제목 `매일 저녁 8시에 오늘의 밸런스 알려드릴까요?`, 설명 `출석 기록도 이어갈 수 있어요. 언제든 알림 설정에서 끌 수 있어요.`, 버튼 `받기` / `나중에`. 노출: 이 앱 버전에서 첫 투표가 반영된 직후(`api/votes.ts`의 `recordVoteForReview` 호출 지점과 오늘의 밸런스·비회원 투표 반영 지점), 매일 알림이 이미 켜져 있으면 안 띄움. `나중에` → 7일 뒤 다시, 최대 3회. 키: `valanse:push-daily-prompt` `{count, lastAt}`.
- 댓글 권한 안내 문구: 제목 `댓글이 달리면 알려드릴까요?`, 버튼 `받기` / `나중에`. 노출: 로그인 회원이 이 버전에서 처음 글이나 댓글을 쓴 직후, 운영체제 권한이 `granted`가 아닐 때만, 한 번. 키 `valanse:push-comment-prompt`.
- `받기`: 매일 안내는 `PUT /push/settings {daily:true}` 후 앱에 권한 요청. 댓글 안내는 앱에 권한 요청만(설정은 기본 켜짐).
- 동의 결과 토스트(sonner `toast`): 켬 `{YYYY.MM.DD} 발란세 매일 알림 수신에 동의했어요`, 끔 `{YYYY.MM.DD} 발란세 매일 알림 수신을 거부했어요`(날짜는 응답 `dailyChangedAt`).
- 설정 페이지 `/settings/notifications`(로그인 불필요): 회원 토글 3개 `매일 알림 (출석·오늘의 밸런스)` / `내 글에 달린 댓글` / `내 댓글에 달린 답글`, 비회원 토글 1개(매일). 운영체제 권한이 `granted`가 아니면 상단 안내 `휴대폰 설정에서 발란세 알림을 켜 주세요`.
- 진입점: 마이페이지 메뉴 `알림 설정`, 홈 헤더 오른쪽 알림(벨) 아이콘(앱에서만, 회원·비회원 모두).
- GA: `push_optin { kind: 'daily'|'comment', result: 'accept'|'later'|'denied' }`, `push_open { type }` — 서버가 알림 링크에 붙인 `?from=push&type=daily|comment|reply`를 보고 한 번 보낸 뒤 `router.replace`로 쿼리를 지운다(`PushRegistrar`에서 처리, W2 테스트 `from_push_쿼리면_push_open을_보내고_지운다`).
- 토큰만, 이모지 금지(SVG/iconify), 화면 명세: `SCR-SETTINGS-NOTI-001` 신규, 투표 화면·글쓰기·댓글·홈·마이 명세 갱신. 검증: tsc 0, lint 새 경고 없음, build, Storybook.

## Review Focus
1. **웹 브라우저·구버전 앱** → 벨 아이콘·바텀시트·등록 호출 전혀 없음. 테스트: W1 `__NATIVE_PUSH__없으면_아무것도_하지_않는다`
2. **토큰 갱신 실패로 조용히 로그아웃** → 해제 API 호출. 테스트: W2 `logout_액션이면_해제를_호출한다`
3. **운영체제 권한 거절 상태에서 토글 켜기** → 설정은 저장되고 상단 안내가 보임(토글이 되돌아가지 않음). 테스트: W4 스토리 `권한거절`
4. **매일 안내 `나중에` 3번 뒤** → 다시 안 뜸. 테스트: W3 `세번_미루면_다시_띄우지_않는다`
5. **비회원이 설정 페이지 진입** → 매일 토글 하나만, 로그인 화면으로 보내지 않음. 테스트: W4 `비회원은_매일_토글만_보인다`

---

### Task W1: 브리지·API·타입
**Files:** `types/window.d.ts`(`__NATIVE_PUSH__?: boolean`), `lib/push/bridge.ts`, `lib/push/api.ts`, `types/push.ts`, 테스트 `lib/push/*.test.ts`
**Produces:** `isPushSupported(): boolean`, `requestPushPermission(): void`, `requestPushStatus(): void`, `onNativePush(cb: (d: PushDetail) => void): () => void`, `registerDevice(token, platform): Promise<void>`, `unlinkDevice(token): Promise<void>`, `getPushSettings(token): Promise<PushSettings>`, `updatePushSettings(token, patch): Promise<PushSettings & {dailyChangedAt: string | null}>`. `PushSettings = { daily: boolean; comment?: boolean; reply?: boolean }`. 로그인 시 authApi, 아니면 publicApi.
- 테스트: `__NATIVE_PUSH__없으면_아무것도_하지_않는다`, `요청은_JSON_postMessage로_보낸다`, `nativePush_이벤트를_콜백으로_전달`
- [ ] … → 커밋 `feat(web): 푸시 브리지와 설정 API 클라이언트 추가`

### Task W2: 토큰 등록·로그인 상태 연동
**Files:** `components/_shared/pushRegistrar.tsx`(앱 루트 `providers.tsx`에 마운트), `store/` 리스너(logout 시 해제), 로그인 성공 지점에서 재등록
- 테스트: `token_이벤트가_오면_등록하고_저장한다`, `로그인하면_다시_등록한다`, `logout_액션이면_해제를_호출한다`, `from_push_쿼리면_push_open을_보내고_지운다`
- [ ] … → 커밋 `feat(web): 앱 푸시 토큰 등록과 로그아웃 해제 추가`

### Task W3: 권한 안내 바텀시트 2종
**Files:** `components/_shared/push/pushPromptSheet.tsx`(문구를 props로 받는 공용 시트, 기존 바텀시트 스타일 재사용), `lib/push/promptPolicy.ts`(노출 판단), 투표 반영 지점·글/댓글 작성 성공 지점 연결, 스토리
**Produces:** `shouldShowDailyPrompt(state, now, dailyEnabled): boolean`, `recordDailyPromptLater(now)`, `shouldShowCommentPrompt(isMember, permission, shownBefore): boolean`
- 테스트: `첫_투표_뒤에_띄운다`, `매일알림_켜져있으면_안_띄운다`, `나중에_7일_안에는_안_띄운다`, `세번_미루면_다시_띄우지_않는다`, `댓글안내는_권한_granted면_안_띄운다`, `댓글안내는_비회원에게_안_띄운다`, `받기를_누르면_설정_저장후_권한_요청`
- [ ] … → 커밋 `feat(web): 매일·댓글 알림 권한 안내 추가`

### Task W4: 알림 설정 페이지와 진입점
**Files:** `app/(public)/settings/notifications/page.tsx`(noindex), `components/pages/settings/notificationSettings.tsx` + 스토리(회원/비회원/권한거절), 마이페이지 메뉴, 홈 헤더 벨 아이콘, `docs/screens/SCR-SETTINGS-NOTI-001.md` + 관련 명세 갱신
- 테스트: `비회원은_매일_토글만_보인다`, `회원은_토글_3개`, `매일_토글을_켜면_동의_토스트`, `권한_granted가_아니면_안내가_보인다`
- [ ] … → 커밋 `feat(web): 알림 설정 페이지와 진입점 추가`
