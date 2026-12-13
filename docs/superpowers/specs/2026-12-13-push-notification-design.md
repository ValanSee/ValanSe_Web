# 앱 푸시 알림 설계

- 작성일: 2026-12-13 · 범위: 앱(`ValanSe_Native`), 웹(`apps/web`), 서버(`ValanSe_Server`)
- 단계: "매일 들어오게 만들기" 후속 (①출석·연속 참여, ②MBTI 운세, ③주간 랭킹은 운영 반영 완료)

## 1. 의도와 이유
지금 앱에는 사용자에게 가는 알림이 하나도 없다(서버 `common/alert`는 운영자용 디스코드 알림). 두 가지를 하려고 푸시를 붙인다.
- **매일 다시 들어오게**: 출석 연속 기록을 이어가고 오늘의 밸런스에 투표하게 만든다.
- **반응을 바로 알리기**: 내 글에 댓글, 내 댓글에 답글이 달리면 알려서 대화로 다시 끌어온다.

## 2. 목표 / 비목표 / 실패 조건
- 목표: 앱(Android·iOS) 사용자가 매일 20:00 KST 알림을 받고, 회원은 댓글·답글 알림을 받는다. 알림 종류별로 켜고 끌 수 있다. 알림을 누르면 해당 화면으로 바로 간다.
- 비목표: 웹 브라우저 푸시(Web Push), 앱 안 알림함(알림 목록 화면), 비회원 댓글 알림, 마케팅 단체 발송 도구(CMS), 좋아요·랭킹 정산 알림.
- 실패 조건: 알림을 끈 사람(회원·비회원 모두)에게 간다 / 동의 없이 매일 알림이 간다 / 21:00~08:00 KST에 알림이 간다 / 오늘 이미 출석한 회원에게 매일 알림이 간다 / 같은 알림이 두 번 간다(서버 인스턴스 여러 개) / 푸시 발송 실패가 댓글 작성을 실패시킨다 / 내가 단 댓글로 나에게 알림이 간다 / 내가 차단한 사람의 댓글로 알림이 간다 / 구버전 앱에서 웹 알림 UI가 보이거나 깨진다.

## 3. 제약
- 앱: 순수 React Native 0.77 + `react-native-webview` 하나. Expo 없음, Firebase 설정 파일 없음. 현재 Android v25 / iOS 1.1(빌드 4). 웹과는 `postMessage` + `BRIDGE_SCRIPT` 주입 플래그로 통신(`__NATIVE_REVIEW__`, `__APP_VERSION__`, `__APP_PLATFORM__` 등, 웹 `src/types/window.d.ts`).
- 웹: 앱 지원 여부는 플래그로 판단(플래그 없으면 알림 UI 숨김). 토큰만 사용, 이모지 금지(SVG), 화면 명세 동기화(AGENTS.md §0~4). 웹 `MIN_SUPPORTED_APP_VERSION = 23`.
- 서버: 스케줄러는 `@Scheduled(zone = "Asia/Seoul")` + `@SchedulerLock`(ShedLock). 운영 JVM·DB 시각은 **UTC**(#344), 날짜 경계는 `Clock`(Asia/Seoul)로 계산. 이벤트는 `common/alert`의 record 이벤트 패턴. 작업 테이블 + 주기 처리 패턴은 `StorageDeleteTask`/`StorageDeleteTaskScheduler`. 최신 마이그레이션 `V22` → 이번은 `V23`(머지 직전 재확인). enum 컬럼은 `@Enumerated(STRING)` + `@JdbcTypeCode(SqlTypes.VARCHAR)`.
- 댓글 생성 경로: 사람·봇 모두 `CommentService.createComment(voteId, userId, request)`를 거친다(봇은 `ContentSeedPersistenceService`에서 호출). 답글은 `Comment.parent`.
- 출석: `attendance(member_id, attend_date DATE, ...)`. 차단: `member_block`. 봇: `member.is_bot`.
- 법(정보통신망법 제50조): 재방문 유도 알림은 광고성 정보로 보고 **수신 동의 후에만** 보낸다. 21:00~08:00 발송은 별도 동의가 필요하므로 이 시간대에는 보내지 않는다. 문구 앞 "(광고)" 표기 필요 여부는 출시 전 확인(§8).
- 실제 사용 시간대(운영 `activity_event` 60일, KST): 순방문자가 20~23시에 가장 많다. 표본은 작다(활동 회원 9명).

## 4. 접근법
| 방식 | 결과 |
|---|---|
| **Firebase 통일: 앱 `@react-native-firebase/messaging`으로 FCM 토큰(Android·iOS), 서버 Firebase Admin SDK(Java)로 발송** | **선택**: 서버 발송 경로가 하나, Spring에 공식 SDK, 순수 RN 구조를 가장 적게 바꿈 |
| Expo 푸시 서비스(`expo-modules` + `expo-notifications`, 서버는 Expo HTTP API) | 탈락: 순수 RN에 Expo 모듈 기반을 새로 깔아 네이티브 프로젝트가 크게 바뀌고, 외부 중계가 하나 더 생김. Android는 결국 FCM 설정도 필요 |
| Android FCM + iOS APNs 직접 발송 | 탈락: 서버 발송 경로가 둘, 얻는 것이 적음 |

## 5. 정해진 것 (사용자 결정)
- **알림 종류**: 매일 알림(출석·오늘의 밸런스), 내 글에 달린 댓글, 내 댓글에 달린 답글.
- **대상**: 매일 알림은 **회원과 비회원 모두**(앱 사용자). 댓글·답글 알림은 회원만.
- **매일 알림**: 하루 1회 **20:00 KST**. 오늘 이미 출석한 회원은 제외. 회원은 연속 기록을 담은 문구("오늘의 밸런스 나왔어요 · 출석 N일째, 오늘도 이어가세요"), 연속 0일 회원·비회원은 오늘의 밸런스 문구만. 누르면 홈(오늘의 밸런스 카드·출석 시트가 있는 곳).
- **봇 댓글도 알림 대상**: 사람 댓글과 똑같이 보낸다.
- **설정**: 알림별로 켜고 끈다. 회원 3개(매일 / 댓글 / 답글), 비회원 1개(매일). 회원 설정은 회원 단위로 서버에, 비회원 설정은 **기기 단위로 서버에** 저장한다(서버가 발송하므로 기기에만 두면 끈 사람에게도 간다. 앱 쪽 저장은 화면 표시용 사본).
- **설정 화면 위치**: 로그인 없이 들어갈 수 있는 `/settings/notifications` 페이지. 회원은 마이페이지에서, 비회원은 하단 메뉴·홈의 설정 아이콘에서 들어간다(마이페이지 로그인 검사에 예외를 두지 않는다).
- **댓글 알림 권한 요청**: 회원이 이 버전에서 처음 글이나 댓글을 쓴 직후 "댓글이 달리면 알려드릴까요?" 안내로 운영체제 권한을 한 번 더 요청한다(매일 알림을 거절한 회원도 댓글 알림을 받을 수 있게). 댓글 알림은 광고성이 아니라 별도 수신 동의 없이 권한만 받는다.
- **동의 결과 안내(법)**: 매일 알림을 켜거나 끌 때 "YYYY.MM.DD 발란세 매일 알림 수신에 동의했어요 / 수신을 거부했어요" 토스트로 날짜·보낸 곳·결과를 알린다. 동의·철회 시각을 모두 기록한다. 2년마다 재확인은 이번 범위 밖(첫 대상 2028-12, 동의 시각만 기록해 둔다).
- **로그인·로그아웃**: 로그인하면 기기를 회원에 연결하고 회원 설정을 따른다(회원 설정이 아직 없으면 기기 설정을 처음 값으로 가져온다). 로그아웃하면 연결을 끊고 기기 설정으로 돌아간다.

## 6. 설계안 (빌더 참고, 정해진 것 외에는 Claude의 판단)
### 6.1 데이터 (`V23`)
```
push_device
  id            PK
  token         VARCHAR(255) UNIQUE   -- FCM 토큰
  platform      VARCHAR(10)           -- ANDROID / IOS
  member_id     FK member NULL        -- 비회원이면 NULL
  daily_enabled BOOLEAN DEFAULT FALSE -- 비회원일 때 쓰는 설정
  daily_consented_at DATETIME NULL    -- 비회원 매일 알림 동의 시각(법적 기록)
  daily_withdrawn_at DATETIME NULL    -- 철회 시각
  app_version   INT NULL
  last_seen_at  DATETIME
  created_at / updated_at

member_push_setting
  member_id     PK, FK member
  daily_enabled   BOOLEAN DEFAULT FALSE
  daily_consented_at DATETIME NULL
  daily_withdrawn_at DATETIME NULL
  comment_enabled BOOLEAN DEFAULT TRUE
  reply_enabled   BOOLEAN DEFAULT TRUE
  updated_at

push_outbox                            -- 보낼 알림 대기열
  id            PK
  type          VARCHAR(20)   -- DAILY / COMMENT / REPLY
  member_id     NULL          -- 회원 대상(댓글·답글·회원 매일)
  device_id     NULL          -- 비회원 매일
  group_key     VARCHAR(100)  -- 묶어 보내기 키 (예: COMMENT:vote:{id}:member:{id})
  title, body   VARCHAR
  link          VARCHAR(255)  -- 누르면 열 웹 경로
  send_after    DATETIME      -- 이 시각 이후 발송 (방해 금지·묶기 지연)
  status        VARCHAR(10)   -- PENDING / SENT / FAILED / SKIPPED
  attempts      INT
  sent_at       DATETIME NULL
  dedupe_key    VARCHAR(100) NOT NULL UNIQUE
                -- 매일: DAILY:{yyyy-MM-dd}:M{memberId} 또는 DAILY:{yyyy-MM-dd}:D{deviceId}
                -- 댓글·답글: {type}:C{commentId}:M{receiverId}
                -- (MySQL 유니크는 NULL끼리 충돌하지 않으므로 NULL 없는 키 하나로 중복을 막는다)
  created_at
```
### 6.2 흐름
- **토큰 등록**: 앱이 켜질 때마다(그리고 FCM `onTokenRefresh` 때) 토큰을 웹에 전달 → 웹이 `PUT /push/devices`로 upsert(토큰 기준, 로그인 상태면 `member_id` 연결, 비로그인이면 `member_id` NULL로). 로그아웃 시 웹이 연결 해제 API를 부른다. 세션이 끝나는 다른 경로도 처리한다: 토큰 갱신 실패로 조용히 로그아웃될 때(`api/instance/authApi.ts`) 웹이 같은 해제 API를 부르고, 회원 탈퇴 시 서버가 그 회원의 `push_device.member_id`를 NULL로 만들고 `member_push_setting`을 지운다. 안전망으로 비로그인 상태의 `PUT /push/devices` 호출도 연결을 끊는다(Claude의 판단).
- **댓글 알림**: `createComment` 저장 후 이벤트(`CommentCreatedEvent`) 발행 → `@TransactionalEventListener(AFTER_COMMIT)` + 비동기로 `push_outbox`에 넣는다. 받는 사람: 답글이면 부모 댓글 작성자(REPLY), 아니면 글 작성자(COMMENT). 건너뜀: 작성자 본인, 받는 사람이 탈퇴·봇, 받는 사람이 작성자를 차단, 받는 사람 설정 꺼짐.
- **묶어 보내기**: 같은 `group_key`의 PENDING 행이 있으면 새 행을 만들지 않고 개수만 늘려 문구를 "댓글 N개가 달렸어요"로 바꾼다. 첫 행의 `send_after`는 생성 시각 + 2분.
- **방해 금지**: `send_after`가 21:00~08:00 KST에 걸리면 다음 08:00 KST로 미룬다.
- **매일 알림**: 20:00 KST 스케줄러(`@SchedulerLock pushDaily`)가 대상(설정·동의 켜짐, 회원은 오늘 `attend_date` 출석 없음)을 골라 `push_outbox`에 넣는다(유니크로 하루 1회).
- **발송**: 30초마다 스케줄러(`@SchedulerLock pushSend`)가 `send_after <= now`인 PENDING을 가져와, 회원이면 그 회원의 모든 기기 토큰, 비회원이면 그 기기 토큰으로 FCM multicast. `UNREGISTERED`/`INVALID_ARGUMENT` 응답 토큰은 `push_device`에서 삭제. 일시 실패는 `attempts` 증가 후 재시도(최대 3회), 넘으면 FAILED. 발송 직전 설정을 다시 확인한다(대기 중에 끈 경우).
- **실패 알림**: 발송 스케줄러가 연속 실패하면 기존 디스코드 이벤트로 운영자에게 알린다.
### 6.3 API
- `PUT /push/devices` `{ token, platform, appVersion }` (공개, 로그인 시 회원 연결) → `{ deviceId }`
- `DELETE /push/devices/member` `{ token }` (로그아웃 시 연결 해제)
- `GET /push/settings?token=` → 회원이면 `{ daily, comment, reply }`, 비회원이면 `{ daily }`
- `PUT /push/settings` `{ token, daily?, comment?, reply? }` — `daily`를 켜면 동의 시각, 끄면 철회 시각 기록. 응답에 `dailyChangedAt`(웹 토스트 날짜용)
### 6.4 앱 (Native)
- `@react-native-firebase/app` + `messaging`. Android `google-services.json`, iOS `GoogleService-Info.plist` + Push Notifications capability + APNs.
- 브리지: 주입 플래그 `__NATIVE_PUSH__ = true`. 웹 → 앱 메시지 `push:requestPermission`, `push:getStatus`. 앱 → 웹 `push:token { token, platform }`, `push:status { permission: granted|denied|undetermined }`.
- Android 13+ `POST_NOTIFICATIONS` 런타임 권한. iOS는 `requestPermission`.
- 알림 탭: 데이터의 `link`로 WebView 이동(앱이 꺼져 있었으면 `getInitialNotification`, 백그라운드면 `onNotificationOpenedApp`). 앱이 열려 있을 때 도착한 알림(`onMessage`)은 표시하지 않는다.
- 버전: Android v26, iOS 1.2. 웹 `MIN_SUPPORTED_APP_VERSION`은 올리지 않는다(구버전은 플래그가 없어 알림 UI만 숨김).
### 6.5 웹
- **권한 안내(동의)**: 첫 투표를 마친 직후 바텀시트 "매일 저녁 8시에 오늘의 밸런스 알려드릴까요?" [받기] [나중에]. [받기] → `daily` 켜기(동의 기록) + 앱에 권한 요청. [나중에] → 7일 뒤 다시, 최대 3번까지만 띄운다. "첫 투표"는 **이 기능이 들어간 앱 버전에서의 첫 투표**(일반·오늘의 밸런스·비회원 투표 모두 포함)로 본다. 그래야 기존 사용자도 안내를 받는다. 앱(`__NATIVE_PUSH__`)에서만. (Claude의 판단)
- **댓글 권한 안내**: 회원이 이 버전에서 처음 글·댓글을 쓴 직후 바텀시트 "댓글이 달리면 알려드릴까요?" [받기] [나중에]. 이미 운영체제 권한이 있으면 띄우지 않는다.
- **설정 화면**: `/settings/notifications`(공개 경로, 회원 3개 / 비회원 1개 토글). 마이페이지 메뉴와 비회원용 진입점(하단 메뉴·홈 설정 아이콘)에서 연결. 매일 알림 토글 변경 시 동의 결과 토스트. 운영체제 권한이 꺼져 있으면 상단에 "휴대폰 설정에서 알림을 켜 주세요" 안내.
- 로그인·로그아웃 시 토큰 재등록·연결 해제 호출.
- 화면 명세: 신규 `SCR-SETTINGS-NOTI-001`(알림 설정), 매일 알림 안내 바텀시트는 투표 화면, 댓글 권한 안내는 글쓰기·댓글 화면 명세에 추가.
- GA: `push_open { type }`(알림 탭으로 진입), `push_optin { kind: daily|comment, result: accept|later|denied }`.

## 7. 직접 해야 하는 일 (사용자)
1. Firebase 프로젝트 생성, Android(`com.valanse` 계열 패키지명)·iOS(`com.valanse`) 앱 등록, 설정 파일 2개 받기
2. Apple Developer에서 APNs 인증 키(.p8) 발급 → Firebase에 업로드
3. Firebase 서비스 계정 키를 운영·개발 서버 환경변수에 등록(값은 에이전트에게 보여주지 않는다)
4. 스토어: Play 데이터 보안(기기 ID 수집 항목), App Store 개인정보 라벨 갱신

## 8. 빌더에게 맡김 / 출시 전 확인
- API·DTO·클래스 이름, 묶기 지연(기본 2분)과 재시도 횟수
- 바텀시트·설정 화면 세부 디자인(토큰만)
- 알림 아이콘(Android 상태바용 단색 아이콘)
- 출시 전 확인: 매일 알림 문구에 "(광고)" 표기가 필요한지, 개인정보처리방침에 기기 토큰 수집 항목 추가
