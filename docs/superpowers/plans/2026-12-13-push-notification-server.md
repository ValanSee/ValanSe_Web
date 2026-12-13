# 앱 푸시 알림 — 서버 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 기기 토큰·알림 설정을 저장하고, 매일 20:00 KST 알림과 댓글·답글 알림을 대기열(`push_outbox`)에 넣어 FCM으로 보낸다.
**Architecture:** 등록·설정 API → `push_device`/`member_push_setting`. 댓글은 `AFTER_COMMIT` 리스너가, 매일 알림은 스케줄러가 `push_outbox`에 넣고, 30초 발송 스케줄러가 Firebase Admin SDK multicast로 보낸다. 모든 스케줄러는 ShedLock.
**Tech Stack:** Spring Boot, JPA, Flyway(MySQL 8), Firebase Admin SDK(Java, `com.google.firebase:firebase-admin`), JUnit5 + Mockito, H2, Testcontainers(마이그레이션)
**Spec:** `ValanSe_Web/docs/superpowers/specs/2026-12-13-push-notification-design.md` (브랜치 `docs/push-notification-spec`)
**작업:** `ValanSe_Server` 새 워크트리, 브랜치 `feat/push-notification` (origin/dev 기준), PR base `dev`.

## Global Constraints
- 시각: DB·JVM은 UTC. 날짜·시간대 판단은 `Clock`(Asia/Seoul, `ClockConfig`)로 하고 저장은 UTC.
- 방해 금지: `send_after`가 KST 21:00 이상 또는 08:00 미만이면 다음 KST 08:00으로 미룬다.
- 매일 알림: `0 0 20 * * *` zone Asia/Seoul, 락 `pushDaily`. 대상 = 설정 `daily_enabled = true` AND `daily_consented_at` 있음. 회원은 오늘(KST) `attendance` 있으면 제외. 회원은 회원 단위 1행, 비회원(연결 회원 없는 기기)은 기기 단위 1행.
- 매일 문구(정확히): 제목 `발란세`. 연속 N≥1 회원 본문 `오늘의 밸런스 나왔어요 · 출석 {N}일째, 오늘도 이어가세요`. 그 외 `오늘의 밸런스 나왔어요. 지금 투표해 보세요`. 링크 `/?from=push&type=daily`(홈: 오늘의 밸런스 카드·출석 시트).
- 댓글 문구: COMMENT 본문 `내 글에 댓글이 달렸어요: {댓글 앞 30자}`, 묶이면 `내 글에 댓글 {N}개가 달렸어요`, 링크 `/poll/{voteId}?from=push&type=comment`. REPLY 본문 `내 댓글에 답글이 달렸어요: {앞 30자}`, 묶이면 `내 댓글에 답글 {N}개가 달렸어요`, 링크 `/poll/{voteId}?from=push&type=reply`. 제목은 모두 `발란세`.
- 댓글 건너뜀: 받는 사람 = 작성자 본인, 받는 사람 탈퇴(`deleted_at`) 또는 봇, 받는 사람이 작성자를 차단(`existsByBlockerIdAndBlockedId(receiver, writer)`), 설정 꺼짐. **봇이 쓴 댓글은 건너뛰지 않는다.**
- 묶기: `group_key` = COMMENT `COMMENT:V{voteId}:M{receiverId}`, REPLY `REPLY:C{parentId}:M{receiverId}`. 같은 키 PENDING 행이 있으면 `count`+1, 본문 갱신. 첫 행 `send_after = now + 2분`(그 뒤 방해 금지 보정).
- `dedupe_key`(NOT NULL UNIQUE): 매일 `DAILY:{yyyy-MM-dd}:M{memberId}` / `DAILY:{yyyy-MM-dd}:D{deviceId}`, 댓글 `{type}:C{commentId}:M{receiverId}`.
- 발송: `*/30 * * * * *`, 락 `pushSend`, 한 번에 최대 200행, `send_after <= now` PENDING. 발송 직전 설정 재확인(꺼졌으면 SKIPPED). FCM `UNREGISTERED`·`INVALID_ARGUMENT` 토큰은 삭제. 그 밖의 실패는 `attempts`+1, 3회 넘으면 FAILED. 토큰이 0개면 SKIPPED. FCM data에 `link`, `type` 포함.
- 설정 기본값: 회원 `daily=false, comment=true, reply=true`, 기기 `daily=false`. `daily`를 true로 바꾸면 `daily_consented_at = now`, false로 바꾸면 `daily_withdrawn_at = now`.
- 마이그레이션 `V23`(머지 직전 재확인). enum 컬럼은 `@Enumerated(STRING)` + `@JdbcTypeCode(SqlTypes.VARCHAR)`.
- 프로퍼티 prefix `push.`: `enabled`(기본 false — 키 없는 환경에서 발송 안 함), `firebase-credentials-base64`(서비스 계정 JSON base64, 환경변수 `FIREBASE_CREDENTIALS_BASE64`). `enabled=false`면 스케줄러는 대기열만 쌓고 발송하지 않는다.
- 푸시 처리 실패가 댓글 작성·출석 등 원래 요청을 실패시키면 안 된다(리스너 예외는 로그로만).

## Review Focus
1. **알림을 끈 뒤 대기 중이던 알림** → 보내지 않음(SKIPPED). 테스트: T4 `대기중_설정을_끄면_보내지_않는다`
2. **21시 이후 달린 댓글** → 다음날 08:00 KST에 발송. 테스트: T3 `21시_이후_댓글은_다음날_8시로_미룬다`
3. **로그아웃 없이 다른 회원이 같은 기기로 로그인** → 기기의 회원이 새 회원으로 바뀜, 이전 회원에게 안 감. 테스트: T2 `같은_토큰을_다른_회원이_등록하면_소유가_바뀐다`
4. **매일 스케줄러 두 번 실행(재시작·수동)** → 하루 1행. 테스트: T5 `같은날_두번_돌아도_한번만_쌓인다`
5. **봇이 단 댓글** → 사람 댓글처럼 글 작성자에게 알림. 테스트: T3 `봇_댓글도_글_작성자에게_알린다`

---

### Task 1: 스키마·엔티티
**Files:** `src/main/resources/db/migration/V23__add_push_notification.sql`, `domain/PushDevice.java`, `domain/MemberPushSetting.java`, `domain/PushOutbox.java`, `domain/enums/PushPlatform.java`(ANDROID, IOS), `domain/enums/PushType.java`(DAILY, COMMENT, REPLY), `domain/enums/PushStatus.java`(PENDING, SENT, FAILED, SKIPPED), 리포지토리 3개; 테스트: 마이그레이션 테스트(Testcontainers), 매핑 테스트(H2)
- 컬럼은 스펙 §6.1 그대로 + `push_outbox.count INT DEFAULT 1`, `push_outbox.comment_snippet VARCHAR(30)`. `push_device.member_id` FK `ON DELETE SET NULL`, `member_push_setting.member_id` FK `ON DELETE CASCADE`. 인덱스: `push_device(member_id)`, `push_outbox(status, send_after)`, `push_outbox(group_key, status)`.
**Produces:** `PushDeviceRepository.findByToken(String)`, `findAllByMemberId(Long)`, `findAllByMemberIdIsNullAndDailyEnabledTrueAndDailyConsentedAtIsNotNull()`; `MemberPushSettingRepository`(PK memberId); `PushOutboxRepository.findFirstByGroupKeyAndStatus(String, PushStatus)`, `findDue(LocalDateTime nowUtc, Pageable)`, `existsByDedupeKey(String)`
- [ ] 테스트 작성 → 실패 확인 → 구현 → 통과 → 커밋 `feat : 푸시 기기·설정·대기열 테이블 추가`

### Task 2: 기기 등록·설정 API
**Files:** `service/PushService/PushDeviceService.java`, `service/PushService/PushSettingService.java`, `controller/PushController.java`, `dto/Push/*`, `SecurityConfig`(`/push/**` permitAll, 로그인 여부는 `SecurityUtils.currentMemberIdOrNull()`), `MemberServiceImpl.deleteMemberById`(탈퇴 시 `unlinkAllForMember` 호출 + 회원 설정 삭제)
**Produces:**
- `PUT /push/devices` `{ token, platform, appVersion }` → `{ deviceId }`. 토큰으로 upsert, `last_seen_at` 갱신. 로그인 상태면 `member_id = 현재 회원`(다른 회원 소유였어도 덮어씀), 비로그인이면 `member_id = null`. 회원 설정 행이 없으면 기기의 `daily_enabled/daily_consented_at`을 복사해 생성.
- `DELETE /push/devices/member` `{ token }` → 204, `member_id = null`.
- `GET /push/settings?token=` → 로그인 `{ "daily": bool, "comment": bool, "reply": bool }`, 비로그인 `{ "daily": bool }`(토큰 없는 기기면 404).
- `PUT /push/settings` `{ token, daily?, comment?, reply? }` → 같은 형태 + `"dailyChangedAt": ISO-8601 KST | null`(이번 요청에서 daily가 바뀌었을 때만). 비로그인이 comment/reply를 보내면 400.
- `PushDeviceService.unlinkAllForMember(Long memberId)`
- 테스트: `비로그인_등록은_회원연결_없이_저장된다`, `로그인_등록은_회원에_연결된다`, `같은_토큰을_다른_회원이_등록하면_소유가_바뀐다`, `처음_로그인하면_기기의_매일설정을_회원설정으로_가져온다`, `daily_켜면_동의시각_끄면_철회시각`, `비회원은_댓글설정을_바꿀_수_없다`, `탈퇴하면_기기연결과_설정이_지워진다`, `비로그인으로_다시_등록하면_회원연결이_끊긴다`
- [ ] … → 커밋 `feat : 푸시 기기 등록·알림 설정 API 추가`

### Task 3: 댓글 알림 대기열
**Files:** `common/push/CommentCreatedEvent.java`(record: commentId, voteId, writerId, parentId, content), `CommentServiceImpl.createComment`(저장 후 `publishEvent`), `service/PushService/CommentPushListener.java`(`@TransactionalEventListener(AFTER_COMMIT)` + `@Async` 또는 `REQUIRES_NEW`, 예외 catch 후 로그), `service/PushService/PushOutboxWriter.java`, `service/PushService/QuietHours.java`
**Produces:** `QuietHours.adjust(ZonedDateTime candidateKst) -> ZonedDateTime`, `PushOutboxWriter.enqueueComment(CommentCreatedEvent)`
- 받는 사람: `parentId != null`이면 부모 댓글 작성자(REPLY), 아니면 글(`Vote.member`) 작성자(COMMENT).
- 테스트: `내_글에_댓글이_달리면_COMMENT가_쌓인다`, `답글은_부모댓글_작성자에게_REPLY`, `내가_내_글에_단_댓글은_건너뛴다`, `차단한_사람의_댓글은_건너뛴다`, `댓글설정이_꺼져있으면_건너뛴다`, `봇_댓글도_글_작성자에게_알린다`, `2분_안에_같은_글_댓글은_한행으로_묶인다`(count 2, 본문 `내 글에 댓글 2개가 달렸어요`), `21시_이후_댓글은_다음날_8시로_미룬다`, `07시59분은_8시로_08시는_그대로`, `리스너가_실패해도_댓글은_저장된다`
- [ ] … → 커밋 `feat : 댓글·답글 알림 대기열 추가`

### Task 4: FCM 발송 스케줄러
**Files:** `build.gradle`(firebase-admin), `common/config/PushProperties.java`, `common/config/FirebaseConfig.java`(`push.enabled=true`일 때만 `FirebaseMessaging` 빈), `service/PushService/PushSender.java`(인터페이스, FCM 구현 `FcmPushSender`), `service/PushService/PushDispatchService.java`, `service/PushService/PushSendScheduler.java`, 실패 알림: `common/alert/PushDispatchEvent.java` + 리스너(연속 3회 실행 실패 시 디스코드, 기존 `DiscordAlertDeduplicator` 사용)
**Produces:** `PushSender.send(List<String> tokens, String title, String body, Map<String,String> data) -> SendResult(List<String> invalidTokens, int successCount, boolean retryable)`, `PushDispatchService.dispatchDue() -> int`
- 테스트(`PushSender` 목): `회원_알림은_그_회원의_모든_기기로_간다`, `비회원_매일알림은_그_기기로만_간다`, `무효_토큰은_삭제된다`, `일시실패는_재시도하고_3회_넘으면_FAILED`, `대기중_설정을_끄면_보내지_않는다`, `토큰이_없으면_SKIPPED`, `send_after_전에는_보내지_않는다`, `push_enabled_false면_발송하지_않는다`
- [ ] … → 커밋 `feat : FCM 푸시 발송 스케줄러 추가`

### Task 5: 매일 알림 스케줄러
**Files:** `service/PushService/DailyPushService.java`, `service/PushService/DailyPushScheduler.java`
**Consumes:** 출석 연속 일수 계산은 기존 출석 서비스의 연속 계산 메서드(`AttendanceRepository.findAttendDatesUpTo` 기반)를 재사용한다. 오늘 출석 여부는 `existsByMember_IdAndAttendDate(memberId, today)`.
**Produces:** `DailyPushService.enqueueToday() -> int`(쌓은 행 수)
- 연속 N = 어제까지 끊기지 않은 출석 일수(오늘은 아직 안 했으므로).
- 테스트: `매일알림_켠_회원만_쌓인다`, `동의시각_없으면_제외`, `오늘_출석한_회원은_제외`, `연속_5일이면_출석_5일째_문구`, `연속_0일이면_기본_문구`, `비회원_기기는_기기단위로_쌓인다`, `회원에_연결된_기기는_기기단위로_쌓지_않는다`, `탈퇴_봇_회원은_제외`, `같은날_두번_돌아도_한번만_쌓인다`
- [ ] … → 커밋 `feat : 매일 20시 푸시 알림 스케줄러 추가`
