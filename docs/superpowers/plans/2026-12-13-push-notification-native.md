# 앱 푸시 알림 — 앱(Native) 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 앱이 FCM 토큰과 알림 권한 상태를 웹에 넘기고, 웹의 요청으로 권한을 묻고, 알림을 누르면 해당 웹 경로를 연다.
**Architecture:** `@react-native-firebase/app` + `messaging`. 푸시 로직은 `src/push.ts`(순수 함수 + Firebase 호출)로 분리하고 `App.tsx`는 브리지 연결만 한다. 웹과는 기존 `postMessage` + `BRIDGE_SCRIPT` 플래그 방식.
**Tech Stack:** React Native 0.77.3, react-native-webview 13.16.1, @react-native-firebase/app·messaging(RN 0.77 호환 최신), Jest
**Spec:** `ValanSe_Web/docs/superpowers/specs/2026-12-13-push-notification-design.md` · **Server contract:** 서버 계획 Task 2 (웹이 호출, 앱은 서버를 직접 부르지 않음)
**작업:** `ValanSe_Native` 새 워크트리, 브랜치 `feat/push-notification` (origin/main 기준), PR base `main`.
**선행(사용자):** Firebase 프로젝트에 Android `com.valanse`·iOS `com.valanse` 앱 등록 → `google-services.json`, `GoogleService-Info.plist` 전달, APNs 키(.p8) Firebase 업로드. 파일이 오기 전에는 Task N1·N2의 JS 부분과 테스트까지 진행하고 빌드 확인은 보류한다.

## Global Constraints
- 브리지 메시지(문자열 JSON, 웹 계획과 같은 값):
  - 주입 플래그: `window.__NATIVE_PUSH__ = true`
  - 웹 → 앱: `{"type":"push:requestPermission"}`, `{"type":"push:getStatus"}`
  - 앱 → 웹: `window.dispatchEvent(new CustomEvent('nativePush', { detail }))`, `detail` = `{ "kind":"token", "token":string, "platform":"android"|"ios" }` 또는 `{ "kind":"status", "permission":"granted"|"denied"|"undetermined" }`
- 앱 → 웹 `token`은 브리지 준비(`__BRIDGE_READY__`) 뒤, 그리고 `onTokenRefresh` 때마다 보낸다. 권한이 없어도 토큰은 발급·전달한다(Android는 권한 없이 토큰 발급 가능, iOS는 `registerDeviceForRemoteMessages` 후).
- `push:getStatus` 요청에는 권한 상태(`status`)와 함께 현재 토큰(`token`)도 다시 보낸다 — 웹이 마운트 전에 온 토큰을 놓치기 때문 (RW5).
- 알림 탭 이동은 전체 페이지 로드(WebView source uri 변경)로 한다 — 웹의 `push_open` 측정이 마운트 시점에 돈다 (RW7).
- `window.__NATIVE_PUSH__ = true`는 콘텐츠 로드 전에 주입한다(`injectedJavaScriptBeforeContentLoaded`) — 웹은 마운트 때 한 번만 확인한다.
- 알림 탭: FCM data `link`(예: `/?from=push&type=daily`, `/poll/12?from=push&type=comment`)를 `https://valanse.kr{link}`로 WebView 이동. `link`가 `/`로 시작하지 않으면 무시(외부 URL 금지). 꺼진 상태 → `getInitialNotification`, 백그라운드 → `onNotificationOpenedApp`. 포그라운드 `onMessage`는 표시하지 않는다.
- Android: `POST_NOTIFICATIONS` 권한(API 33+), 알림 채널 기본값, 상태바 단색 아이콘 `ic_notification`. iOS: Push Notifications capability, Background Modes 불필요(표시 알림만).
- 버전: Android `versionCode 26`/`versionName "26.0"`, 앱 상수 `APP_VERSION = 26`, iOS `MARKETING_VERSION 1.2`, `CURRENT_PROJECT_VERSION 1`.
- 기존 브리지(공유·Apple 로그인·리뷰·종료) 동작을 바꾸지 않는다.

## Review Focus
1. **알림을 눌러 앱이 꺼진 상태에서 켜질 때** → 첫 화면이 아니라 `link` 화면. 테스트: N2 `초기_알림이_있으면_initialUri가_link`
2. **딥링크(Linking)와 알림이 동시에 있을 때** → 알림 `link` 우선. 테스트: N2 `알림_link가_딥링크보다_우선`
3. **`link`에 외부 URL이 들어온 알림** → 이동하지 않음. 테스트: N1 `외부_URL_link는_무시`
4. **권한 거절 후 웹이 다시 요청** → 시스템 창이 안 뜨면 `denied` 상태를 그대로 웹에 보냄(앱이 멈추지 않음). 테스트: N1 `이미_거절이면_denied를_보낸다`
5. **토큰 갱신** → 새 토큰을 웹에 다시 보냄. 테스트: N1 `토큰이_바뀌면_다시_보낸다`

---

### Task N1: 푸시 모듈과 브리지 메시지
**Files:** `package.json`(firebase 패키지), `src/push.ts`, `__tests__/push.test.ts`, `App.tsx`(BRIDGE_SCRIPT에 플래그, `onMessage`에 `push:*` 처리, 브리지 준비 후 토큰·상태 전송)
**Produces:**
- `parsePushMessage(data: string): {type: 'push:requestPermission' | 'push:getStatus'} | null`
- `toWebLink(link: unknown, base = 'https://valanse.kr'): string | null`
- `buildPushEventScript(detail: PushDetail): string` (`window.dispatchEvent(new CustomEvent('nativePush', {detail: ...}))` 문자열, JSON 이스케이프)
- `getPermissionStatus(): Promise<'granted'|'denied'|'undetermined'>`, `requestPermission(): Promise<같은 타입>`, `getToken(): Promise<string | null>`, `onTokenRefresh(cb): () => void`
- 테스트(Firebase 모듈 jest mock): `push_메시지만_파싱한다`, `외부_URL_link는_무시`, `상대경로_link는_전체URL로`, `이벤트_스크립트는_따옴표를_이스케이프`, `이미_거절이면_denied를_보낸다`, `토큰이_바뀌면_다시_보낸다`, `getStatus에_토큰도_답한다`
- [ ] 테스트 작성 → 실패 확인 → 구현 → 통과 → 커밋 `feat: FCM 토큰·알림 권한 브리지 추가`

### Task N2: 알림 탭 이동과 네이티브 설정
**Files:** `App.tsx`(초기 URI 결정에 `getInitialNotification`, `onNotificationOpenedApp` 구독), `src/push.ts`(`resolveInitialUri(notificationLink, deepLink, base)`), Android: `android/build.gradle`·`android/app/build.gradle`(google-services 플러그인, 버전 26), `AndroidManifest.xml`(`POST_NOTIFICATIONS`, 기본 아이콘·채널 meta-data), `res/drawable/ic_notification.xml`; iOS: `Podfile`(`use_frameworks! :linkage => :static` 등 RNFirebase 요구사항), `AppDelegate.swift`(`FirebaseApp.configure()`), `valanseNative.entitlements`(`aps-environment`), Xcode 버전 1.2
**Produces:** `resolveInitialUri(notificationLink: string | null, deepLink: string | null, base: string): string`
- 테스트: `초기_알림이_있으면_initialUri가_link`, `알림_link가_딥링크보다_우선`, `둘_다_없으면_base`
- 확인(설정 파일 받은 뒤): Android 실기기 `npx react-native run-android --mode release`로 토큰 수신·권한 창, Firebase 콘솔 테스트 메시지 탭 → 해당 화면. iOS 실기기 동일.
- [ ] … → 커밋 `feat: 알림 탭 이동과 Firebase 네이티브 설정 추가`, 버전 커밋 `chore: Android 26 · iOS 1.2`
