# 오늘의 밸런스 — 서버 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 하루 1개의 오늘의 밸런스를 예약·자동 선정하고, 그날 표만 따로 세어 참여 +3P, 다음 날 이긴 편 +5P / 완벽한 밸런스 +10P를 정산하는 서버 기능과 API를 만든다.

**Architecture:** 날짜를 PK로 하는 `daily_vote`와 참여 기록 `daily_vote_participation`을 새로 만들고, 기존 `Vote`는 그대로 쓴다. `VoteServiceImpl.processVote`가 오늘 게임일 때만 `DailyVoteParticipationService`에 위임한다. 선정과 정산은 `@Scheduled` + `@SchedulerLock` 스케줄러가 맡고, 결과는 기존 디스코드 알림 계층으로 보낸다.

**Tech Stack:** Spring Boot, JPA(Hibernate), Flyway(MySQL 8), ShedLock, JUnit5 + Mockito, H2(통합 테스트), Testcontainers MySQL(마이그레이션 테스트)

**Spec:** `ValanSe_Web/docs/superpowers/specs/2026-11-25-daily-balance-design.md` (브랜치 `docs/daily-balance-spec`)

**작업 저장소:** `ValanSe_Server`. `origin/dev`에서 브랜치 `feat/daily-balance`를 만든다(서버는 dev에 먼저 머지 → 운영은 main). 워크트리에서 작업한다.

## Global Constraints

- 날짜는 모두 **KST**: `LocalDate.now(clock)` (`ClockConfig`의 `Clock`은 `Asia/Seoul`). JVM과 DB `created_at`은 **UTC**다(#344). `LocalDate.now()`나 `LocalDateTime.now()`를 인자 없이 쓰지 않는다.
- 포인트: 참여 `DAILY_VOTE` = **3**, 이긴 편 `DAILY_WIN` = **5**, 완벽한 밸런스 `DAILY_TIE` = **10**. 봇은 `givePoint`가 이미 제외한다.
- 무승부 = 오늘 표 A == B **그리고** A + B > 0. 0:0이면 `winner = NONE`, 보너스 없음.
- 이긴 쪽 = 정산 시점의 **오늘 표**(`current_option_id` 기준), 보너스 대상 = **첫 선택**(`first_option_id`)이 이긴 쪽인 참여자.
- 참여 포인트는 **날짜당 회원 1회**다(그날 도중 게임이 교체돼도 1회).
- 자동 선정 후보: 삭제 안 됨, 선택지 정확히 2개, `daily_vote`에 쓰인 적 없음, `report(report_type='VOTE')` 0건, 봇 작성 포함. 1순위는 최근 **14일** 안에 생성된 게임(최신순), 없으면 `reactivityScore` 내림차순.
- 스케줄: 선정 `0 30 23 * * *`, 정산 `0 0 0 * * *`, zone `Asia/Seoul`. 프로퍼티 prefix는 `daily-vote.`, `enabled` 기본값 `true`.
- CMS 예약·변경·취소는 **내일 이후 날짜만** 된다. 예약도 선택지 2개인 게임만 받는다.
- 마이그레이션 번호: `V17` (dev·main 모두 최신이 V16).

## Review Focus

1. **예전에 투표한 회원이 오늘 같은 쪽을 처음 누름** → 취소되지 않고 참여로 기록, +3P, 누적 `voteCount`는 그대로. 테스트: Task 4 `예전_투표자가_같은쪽을_처음_누르면_취소되지_않고_참여된다`
2. **오늘 참여 후 같은 쪽을 다시 누름(취소)** → 누적 표는 취소되고 `current_option_id = null`, 첫 선택과 받은 3P는 유지, 다시 눌러도 3P 추가 없음. 테스트: Task 4 `참여후_취소하고_다시_투표해도_포인트는_한번만`
3. **정산이 두 번 실행됨**(재시작, 수동 재실행) → 두 번째는 아무것도 지급하지 않음. 테스트: Task 6 `이미_정산된_날은_다시_지급하지_않는다`
4. **자정을 넘긴 직후의 투표** (KST 00:00:05, UTC로는 전날 15:00) → 새 날짜의 게임으로 처리. 테스트: Task 4 `날짜는_KST_기준으로_판단한다`
5. **오늘 게임이 삭제됨 / purge됨** → 즉시 다른 게임으로 교체, purge는 FK 오류 없이 완료되고 `daily_vote` 스냅샷은 남음. 테스트: Task 8 `오늘_게임을_삭제하면_즉시_교체된다`, `퍼지해도_daily_vote_스냅샷은_남는다`

---

### Task 1: 스키마, 엔티티, 리포지토리

**Files:**
- Create: `src/main/resources/db/migration/V17__add_daily_vote.sql`
- Create: `src/main/java/com/valanse/valanse/domain/DailyVote.java`, `domain/DailyVoteParticipation.java`
- Create: `domain/enums/DailyVoteSource.java` (`RESERVED, AUTO`), `domain/enums/DailyVoteWinner.java` (`A, B, TIE, NONE`)
- Create: `repository/DailyVoteRepository.java`, `repository/DailyVoteParticipationRepository.java`
- Test: `src/test/java/com/valanse/valanse/migration/DailyVoteMigrationTest.java` (Testcontainers, `SearchKeywordMigrationTest`와 같은 방식)

**Interfaces:**
- Produces:
  - `DailyVote` 필드: `LocalDate voteDate`(PK), `Long voteId`(nullable, **연관관계 아님** — `Vote`의 `@Where(deleted_at IS NULL)` 때문에 삭제된 지난 게임을 로딩하다 실패하지 않도록), `DailyVoteSource source`, `String questionSnapshot`, `String optionASnapshot`, `String optionBSnapshot`, `Long optionAId`, `Long optionBId`, `DailyVoteWinner winner`(nullable), `Integer settledACount`, `Integer settledBCount`, `LocalDateTime settledAt`, `createdAt`, `updatedAt`
  - `DailyVote.assign(Vote vote, DailyVoteSource source)`: `voteId`와 스냅샷 5개 필드를 갱신한다(선택지는 `label` A/B 순).
  - `DailyVote.settle(int a, int b, DailyVoteWinner winner, LocalDateTime now)`
  - `DailyVoteParticipation` 필드: `Long id`, `LocalDate voteDate`, `Long voteId`, `Member member`, `Long firstOptionId`, `Long currentOptionId`(nullable), `int participationPoint`, `Integer bonusPoint`(nullable), `createdAt`
  - `DailyVoteRepository extends JpaRepository<DailyVote, LocalDate>`: `Optional<DailyVote> findByVoteDateAndVoteId(LocalDate, Long)`, `List<DailyVote> findByVoteDateBetweenOrderByVoteDateAsc(LocalDate, LocalDate)`, `Slice<DailyVote> findByVoteDateLessThanEqualOrderByVoteDateDesc(LocalDate, Pageable)`, `List<DailyVote> findByVoteIdAndVoteDateGreaterThanEqual(Long voteId, LocalDate from)`
  - `DailyVoteParticipationRepository`: `Optional<DailyVoteParticipation> findByVoteDateAndVoteIdAndMember_Id(LocalDate, Long, Long)`, `boolean existsByVoteDateAndMember_IdAndParticipationPointGreaterThan(LocalDate, Long, int)`, `List<DailyVoteParticipation> findByVoteDateAndVoteId(LocalDate, Long)`, `long countByVoteDateAndVoteIdAndCurrentOptionId(LocalDate, Long, Long)`

- [ ] **Step 1: 마이그레이션 테스트 작성** — 테스트 `daily_vote_테이블이_생성된다`, `같은_날짜_회원_게임_참여는_중복_거부`(같은 `(vote_date, vote_id, member_id)` 두 번 insert → `SQLIntegrityConstraintViolationException`), `vote를_지우면_daily_vote_vote_id는_null`(FK `ON DELETE SET NULL`)
- [ ] **Step 2: 실행해서 실패 확인** — `./gradlew test --tests '*DailyVoteMigrationTest'` → FAIL (테이블 없음)
- [ ] **Step 3: `V17__add_daily_vote.sql` 작성** — V15처럼 파일 머리에 한국어 주석으로 목적을 적는다. `daily_vote(vote_date DATE PK, vote_id BIGINT NULL FK vote ON DELETE SET NULL, source VARCHAR(20) NOT NULL, question_snapshot TEXT, option_a_snapshot/option_b_snapshot VARCHAR(255), option_a_id/option_b_id BIGINT, winner VARCHAR(10) NULL, settled_a_count/settled_b_count INT NULL, settled_at DATETIME(6) NULL, created_at/updated_at DATETIME(6))`. `daily_vote_participation(id PK AI, vote_date DATE NOT NULL FK daily_vote, vote_id BIGINT NULL, member_id BIGINT NOT NULL FK member ON DELETE CASCADE, first_option_id BIGINT NULL, current_option_id BIGINT NULL, participation_point INT NOT NULL DEFAULT 0, bonus_point INT NULL, created_at DATETIME(6), UNIQUE uk_dvp_date_vote_member(vote_date, vote_id, member_id), KEY idx_dvp_date_member(vote_date, member_id))`. 선택지 id에는 FK를 걸지 않는다(purge가 vote_option을 지운다).
- [ ] **Step 4: 엔티티, enum, 리포지토리 작성** — `@Enumerated(STRING)`. 테스트용 H2는 `ddl-auto: create`라 엔티티 매핑이 곧 스키마다.
- [ ] **Step 5: 테스트 통과 확인** — `./gradlew test --tests '*DailyVoteMigrationTest'` → PASS
- [ ] **Step 6: 커밋** — `feat : 오늘의 밸런스 테이블과 엔티티 추가`

### Task 2: 포인트 유형

**Files:**
- Modify: `domain/enums/PointType.java`, `service/PointService/PointServiceImpl.java` (`givePoint` switch, 상수)
- Test: `src/test/java/com/valanse/valanse/service/PointService/PointServiceImplTest.java` (없으면 생성)

**Interfaces:**
- Produces: `PointType.DAILY_VOTE`, `PointType.DAILY_WIN`, `PointType.DAILY_TIE`. `pointService.givePoint(memberId, PointType.DAILY_*)`

- [ ] **Step 1: 테스트** — `DAILY_VOTE는_3포인트`, `DAILY_WIN은_5포인트`, `DAILY_TIE는_10포인트` (`addPointAtomically(memberId, 3L/5L/10L)` 호출, `PointHistory.amount` 검증)
- [ ] **Step 2: 실패 확인** — `./gradlew test --tests '*PointServiceImplTest'` → FAIL (컴파일 오류)
- [ ] **Step 3: 구현** — `DAILY_VOTE_POINT = 3L`, `DAILY_WIN_POINT = 5L`, `DAILY_TIE_POINT = 10L` 상수와 switch 분기를 추가한다.
- [ ] **Step 4: 통과 확인**
- [ ] **Step 5: 커밋** — `feat : 오늘의 밸런스 포인트 유형 추가`

### Task 3: 오늘 표 집계와 참여 서비스

**Files:**
- Create: `service/DailyVoteService/DailyVoteParticipationService.java` (+ `Impl`)
- Create: `dto/DailyVote/DailyVoteTally.java` (`record DailyVoteTally(long aCount, long bCount)`), `dto/DailyVote/DailyVoteReward.java` (`record DailyVoteReward(int point, boolean alreadyRewarded)`)
- Test: `src/test/java/com/valanse/valanse/service/DailyVoteService/DailyVoteParticipationServiceImplTest.java` (Mockito)

**Interfaces:**
- Consumes: Task 1 리포지토리, Task 2 `PointType.DAILY_VOTE`, `Clock`
- Produces:
  - `Optional<DailyVote> findTodayFor(Long voteId)`: `findByVoteDateAndVoteId(LocalDate.now(clock), voteId)`
  - `boolean hasParticipated(DailyVote today, Long memberId)`
  - `DailyVoteReward participate(DailyVote today, Member member, Long chosenOptionId)`: 참여 기록을 insert(first = current = chosen)한다. `existsByVoteDateAndMember_IdAndParticipationPointGreaterThan(date, memberId, 0)`가 false면 `givePoint(DAILY_VOTE)`를 호출하고 `participationPoint = 3`, 아니면 0과 `alreadyRewarded = true`
  - `void updateCurrentOption(DailyVote today, Long memberId, Long optionIdOrNull)`
  - `DailyVoteTally tally(DailyVote dv)`: `countByVoteDateAndVoteIdAndCurrentOptionId`로 A/B를 센다

> 스펙 7절은 1회 제한을 `PointHistory`로 확인한다고 적었다. 하지만 `PointHistory.createdAt`은 UTC라 날짜 경계 변환이 필요하다. 그래서 참여 테이블의 `participation_point > 0` 존재 여부로 대신 확인한다. 의미는 같다.

- [ ] **Step 1: 테스트** — `첫_참여면_3포인트를_주고_기록한다`, `같은날_다른게임에_참여해도_포인트는_한번`(교체 시나리오: exists=true → `givePoint` 호출 없음, `point=0, alreadyRewarded=true`), `tally는_current_option_기준으로_센다`, `findTodayFor는_clock의_KST_날짜를_쓴다`(clock = `2026-11-25T15:00:05Z` → 조회 날짜 `2026-11-26`)
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인**
- [ ] **Step 5: 커밋** — `feat : 오늘의 밸런스 참여 기록과 집계`

### Task 4: `processVote` 연동

**Files:**
- Modify: `service/VoteService/VoteServiceImpl.java:374-466` (`processVote`), `dto/Vote/VoteCancleResponseDto.java`
- Create: `dto/DailyVote/DailyVoteStatus.java` (`record DailyVoteStatus(DailyVoteReward reward, DailyVoteTally todayTally)`)
- Test: `src/test/java/com/valanse/valanse/service/VoteService/VoteServiceImplDailyTest.java` (Mockito, `VoteServiceImplTest`와 같은 `@Mock` 구성 + `DailyVoteParticipationService`)

**Interfaces:**
- Consumes: Task 3 전체
- Produces: `VoteCancleResponseDto`에 `private DailyVoteStatus daily;`를 추가한다(오늘 게임이 아니면 null). 기존 4인자 생성자는 그대로 두고 setter로 채운다(`@Data`).

**분기 규칙** (오늘 게임 `today`가 있을 때만, 없으면 기존 코드 그대로):
- 참여 전 + 기존 `MemberVoteOption`이 **같은 쪽** → 취소 분기를 건너뛰고(누적 카운트 변화 없음, `isVoted = true`) `participate`
- 참여 전 + 기존이 **다른 쪽** → 기존 재선택 분기 실행 후 `participate(새 선택)`
- 참여 전 + 기존 없음 → 기존 생성 분기 실행 후 `participate`
- 참여 후 → 기존 분기 그대로 실행 후 `updateCurrentOption(취소면 null, 아니면 새 선택)`
- 마지막에 `daily = new DailyVoteStatus(reward 또는 (0, true), tally(today))`

동시성: `findVoteForUpdate`가 vote 행을 비관적 락으로 잡으므로 같은 게임의 요청은 순서대로 처리된다. 유니크 제약은 마지막 방어선이다.

- [ ] **Step 1: 테스트**
  - `오늘게임이_아니면_기존동작_그대로이고_daily는_null`
  - `예전_투표자가_같은쪽을_처음_누르면_취소되지_않고_참여된다` (`memberVoteOptionRepository.delete` 호출 없음, `isVoted=true`, `participate` 1회)
  - `예전_투표자가_다른쪽을_처음_누르면_재선택후_참여된다`
  - `참여후_취소하고_다시_투표해도_포인트는_한번만` (두 번째 이후 `participate` 미호출, `updateCurrentOption(..., null)` 후 `updateCurrentOption(..., optionId)`)
  - `날짜는_KST_기준으로_판단한다` (`findTodayFor` 스텁으로 날짜 판단을 Task 3에 맡겼는지 확인)
  - `응답에_오늘표와_보상이_담긴다`
- [ ] **Step 2: 실패 확인** — `./gradlew test --tests '*VoteServiceImplDailyTest'`
- [ ] **Step 3: 구현** — 분기는 `processVote` 안에 늘어놓지 말고 private 메서드(`handleDailyVote(...)`)로 분리한다.
- [ ] **Step 4: 통과 확인 + 기존 회귀** — `./gradlew test --tests '*VoteServiceImplTest' --tests '*VoteControllerTest' --tests '*ConcurrencyIntegrityTest'` → 전부 PASS
- [ ] **Step 5: 커밋** — `feat : 오늘의 게임 투표 시 참여 기록과 포인트 지급`

### Task 5: 자동 선정

**Files:**
- Create: `service/DailyVoteService/DailyVoteSelector.java`
- Modify: `repository/VoteRepository.java` (후보 쿼리 2개)
- Test: `src/test/java/com/valanse/valanse/service/DailyVoteService/DailyVoteSelectorIntegrationTest.java` (`@SpringBootTest` + H2, 실제 쿼리 검증)

**Interfaces:**
- Produces:
  - `VoteRepository.findDailyCandidatesRecent(LocalDateTime createdAfterUtc, Pageable)` / `findDailyCandidatesByReactivity(Pageable)`. 조건은 Global Constraints의 후보 조건이다(`SIZE(v.voteOptions) = 2`, `NOT EXISTS DailyVote dv WHERE dv.voteId = v.id`, `NOT EXISTS Report r WHERE r.reportType = VOTE AND r.targetId = v.id`).
  - `Optional<Vote> DailyVoteSelector.pickCandidate()`: 최근 14일(KST 기준 경계를 UTC로 변환해 조회. `VoteServiceImpl.toUtc`와 같은 방식) → 없으면 반응성 순
  - `Optional<DailyVote> DailyVoteSelector.ensureAutoFor(LocalDate date)`: 그날 `daily_vote`가 없으면 후보로 `AUTO` 생성. 이미 있으면 그대로 반환. 후보가 없으면 empty

- [ ] **Step 1: 테스트** — `선택지가_3개면_후보가_아니다`, `신고된_게임은_후보가_아니다`, `이미_오늘의_게임이었던_게임은_후보가_아니다`, `삭제된_게임은_후보가_아니다`, `최근_14일_게임이_없으면_반응성순으로_고른다`, `봇이_만든_게임도_후보다`, `예약이_있으면_ensureAutoFor는_덮어쓰지_않는다`
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인**
- [ ] **Step 5: 커밋** — `feat : 오늘의 밸런스 자동 선정`

### Task 6: 정산

**Files:**
- Create: `service/DailyVoteService/DailyVoteSettlementService.java`
- Test: `src/test/java/com/valanse/valanse/service/DailyVoteService/DailyVoteSettlementServiceTest.java` (Mockito)

**Interfaces:**
- Consumes: Task 3 `tally`, Task 2 포인트 유형
- Produces: `Optional<DailyVote> settle(LocalDate date)`. `settledAt != null`이거나 행이 없으면 empty. 처리 후 `DailyVote.settle(...)`로 정산 결과를 기록하고, 참여자별 `bonusPoint`를 저장한다(이긴 편 5, 무승부 10, 나머지 0). 하나의 `@Transactional`에서 처리한다.

- [ ] **Step 1: 테스트** — `A가_많으면_첫선택이_A인_참여자만_5포인트`(첫 선택 A였다가 B로 바꾼 사람도 5P, 첫 선택 B였다가 A로 바꾼 사람은 0P), `동률이면_전원_10포인트`, `0대0이면_NONE이고_보너스없음`, `이미_정산된_날은_다시_지급하지_않는다`, `정산값은_settledACount와_settledBCount에_저장된다`, `교체된_날은_최종게임_참여자만_정산한다`(`findByVoteDateAndVoteId(date, dv.getVoteId())`만 대상)
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인**
- [ ] **Step 5: 커밋** — `feat : 오늘의 밸런스 정산`

### Task 7: 스케줄러와 디스코드 알림

**Files:**
- Create: `service/DailyVoteService/DailyVoteScheduler.java`, `common/config/DailyVoteProperties.java` (`daily-vote.enabled`, `select-cron`, `settle-cron`, `zone`)
- Create: `common/alert/DailyVoteEvent.java`, `common/alert/DailyVoteEventListener.java`
- Modify: `common/alert/DiscordWebhookClient.java` (`send(DailyVoteEvent)` 오버로드 + payload)
- Test: `.../service/DailyVoteService/DailyVoteSchedulerTest.java`, `.../common/alert/DiscordWebhookClientTest.java`(케이스 추가)

**Interfaces:**
- Produces:
  - `record DailyVoteEvent(Type type, LocalDate date, Long voteId, String question, String source, String detail)`. `Type { SELECTED, NO_CANDIDATE, REPLACED, RESERVATION_CANCELLED, SETTLED }`
  - `DailyVoteScheduler.selectTomorrow()` (23:30, lock `dailyVoteSelect`): `ensureAutoFor(today+1)`. 결과가 AUTO로 새로 생겼으면 `SELECTED`, 없으면 `NO_CANDIDATE`. 이미 예약돼 있으면 알림 없음
  - `DailyVoteScheduler.settleAndEnsureToday()` (00:00, lock `dailyVoteSettle`): `settle(today-1)` → `SETTLED` 알림(득표, 승자). 그다음 `ensureAutoFor(today)` 안전망으로, 새로 생겼으면 `SELECTED`, 후보가 없으면 `NO_CANDIDATE`
  - 알림 문구에는 CMS 링크 대신 날짜, 질문, 출처를 넣는다. `username`은 `"ValanSe Daily Vote"`

- [ ] **Step 1: 테스트** — `enabled가_false면_아무것도_안한다`, `내일_예약이_있으면_알림을_보내지_않는다`, `후보가_없으면_NO_CANDIDATE를_발행한다`, `자정에는_어제를_정산하고_오늘이_비면_채운다`; 웹훅 클라이언트는 `DailyVoteEvent_payload에_질문과_날짜가_들어간다`
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현** — 이벤트는 `ApplicationEventPublisher`로 발행하고, 리스너는 `ContentSeedRunEventListener`와 같이 `@Async(ALERT_EXECUTOR)` + `@ConditionalOnProperty(alert.discord.enabled)`로 만든다.
- [ ] **Step 4: 통과 확인**
- [ ] **Step 5: 커밋** — `feat : 오늘의 밸런스 선정·정산 스케줄러와 디스코드 알림`

### Task 8: 삭제와 퍼지 대응

**Files:**
- Modify: `service/VoteService/VoteServiceImpl.java:827-847` (`deleteVote`), `service/PurgeService/SoftDeletePurgeService.java` (`purgeVotes` 루프)
- Create: `service/DailyVoteService/DailyVoteLifecycleService.java`
- Test: `.../service/DailyVoteService/DailyVoteLifecycleServiceTest.java`, `.../service/PurgeService/SoftDeletePurgeServiceDailyVoteTest.java` (H2 통합)

**Interfaces:**
- Produces: `void onVoteDeleted(Long voteId)`: 오늘 행이 이 게임이면 `pickCandidate()`로 `assign(새 게임, AUTO)` → `REPLACED` 알림(후보가 없으면 `NO_CANDIDATE`). 내일 이후 행이면 삭제 → `RESERVATION_CANCELLED` 알림. 과거 행은 건드리지 않는다(스냅샷 유지).
- `deleteVote`는 `softDelete()` 뒤에 `onVoteDeleted(voteId)`를 호출한다.
- `purgeVotes`는 `delete from vote_option` 전에 `update daily_vote set vote_id = null where vote_id = ?`와 `update daily_vote_participation set vote_id = null, first_option_id = null, current_option_id = null where vote_id = ?`를 실행한다.

- [ ] **Step 1: 테스트** — `오늘_게임을_삭제하면_즉시_교체된다`(교체된 행의 스냅샷이 새 게임), `내일_예약된_게임을_삭제하면_예약이_풀린다`, `지난_날짜는_삭제해도_그대로다`, `퍼지해도_daily_vote_스냅샷은_남는다`(퍼지 후 `daily_vote.vote_id IS NULL`, `question_snapshot` 유지, 예외 없음)
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인 + 회귀** — `./gradlew test --tests '*Purge*' --tests '*VoteControllerTest'`
- [ ] **Step 5: 커밋** — `feat : 오늘의 게임 삭제·퍼지 시 교체와 스냅샷 보존`

### Task 9: 공개 API

**Files:**
- Create: `controller/DailyVoteController.java`, `service/DailyVoteService/DailyVoteQueryService.java`
- Create: `dto/DailyVote/DailyVoteTodayResponse.java`, `DailyVoteSummary.java`, `DailyVoteListResponse.java`
- Modify: `common/config/SecurityConfig.java` (`GET /daily-votes/**` permitAll, 기존 `GET /votes/**` 줄 옆)
- Test: `src/test/java/com/valanse/valanse/controller/DailyVoteControllerTest.java` (`@SpringBootTest` + MockMvc + H2)

**Interfaces:**
- Produces (JSON 필드명 그대로 웹 계획에서 쓴다):
  - `GET /daily-votes/today` → `DailyVoteTodayResponse { String date; OffsetDateTime endsAt; Long voteId; String question; List<Option{Long id; String label; String content}> options; long todayACount; long todayBCount; Long authorId; Boolean authorBlockedByMe; MyParticipation my; DailyVoteSummary yesterday }`. `MyParticipation { Long firstOptionId; Long currentOptionId; int participationPoint }`(비로그인·미참여면 null). `endsAt` = 다음 날 KST 00:00(`+09:00`). 오늘 행이 없으면 `204 No Content`
  - `DailyVoteSummary { String date; Long voteId(nullable); String question; String optionA; String optionB; Integer aCount; Integer bCount; String winner; Integer myBonusPoint(로그인 + 참여 시) }`. 정산 전이면 `winner = null`
  - `GET /daily-votes?cursor={yyyy-MM-dd}&size=20` → `DailyVoteListResponse { List<DailyVoteSummary> items; String nextCursor }`. 오늘 이전의 정산된 날만, 날짜 내림차순
  - `GET /daily-votes/{yyyy-MM-dd}` → `DailyVoteSummary`. 없거나 미래 날짜면 404
  - 로그인 여부는 `SecurityUtils.currentMemberIdOrNull()`. `authorBlockedByMe`는 `MemberBlockRepository`로 확인한다(비로그인이면 null)

- [ ] **Step 1: 테스트** — `비로그인도_오늘게임을_조회한다`, `오늘게임이_없으면_204`, `endsAt은_다음날_KST_자정`, `로그인하면_내_참여와_차단여부가_담긴다`, `어제_정산결과가_yesterday에_담긴다`, `목록은_정산된_지난날만_내림차순`, `미래날짜_조회는_404`
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현** — `@Operation` 설명은 기존 컨트롤러처럼 한국어로 단다.
- [ ] **Step 4: 통과 확인**
- [ ] **Step 5: 커밋** — `feat : 오늘의 밸런스 조회 API`

### Task 10: 관리자 API

**Files:**
- Create: `controller/DailyVoteAdminController.java`, `service/DailyVoteService/DailyVoteAdminService.java`, `dto/DailyVote/DailyVoteAdminItem.java`, `DailyVoteReserveRequest.java` (`Long voteId`)
- Modify: `common/config/SecurityConfig.java` (`/admin/daily-votes/**` `hasRole("ADMIN")`, 기존 admin 줄 묶음에)
- Modify: `common/message/` 에 `DailyVoteErrorMessage` enum 추가 (`PAST_OR_TODAY_NOT_EDITABLE`, `OPTION_COUNT_MUST_BE_TWO`, `VOTE_NOT_FOUND`, `NOT_RESERVED`)
- Test: `src/test/java/com/valanse/valanse/controller/DailyVoteAdminControllerTest.java`

**Interfaces:**
- Produces:
  - `GET /admin/daily-votes?from=&to=` → `List<DailyVoteAdminItem { String date; Long voteId; String question; String source; boolean settled; Integer aCount; Integer bCount }>`. 빈 날짜는 응답에 없다(CMS가 채움). 최대 범위 62일
  - `PUT /admin/daily-votes/{date}` body `{ voteId }` → 내일 이후만(아니면 400 `PAST_OR_TODAY_NOT_EDITABLE`), 선택지 2개만(400), 있으면 `assign(vote, RESERVED)`, 없으면 생성
  - `DELETE /admin/daily-votes/{date}` → 내일 이후만. 행 삭제(RESERVED든 AUTO든). 그날은 23:30에 다시 자동 선정된다
- [ ] **Step 1: 테스트** — `관리자가_아니면_403`, `오늘_날짜는_예약할_수_없다`, `선택지_3개_게임은_예약할_수_없다`, `예약하면_RESERVED로_저장되고_스냅샷이_채워진다`, `자동선정된_내일을_예약으로_바꿀수있다`, `미래_예약을_취소한다`
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인 + 전체 테스트** — `./gradlew test` → 전부 PASS
- [ ] **Step 5: 커밋** — `feat : 오늘의 밸런스 관리자 예약 API`

---

## 이후 계획 (별도 문서)
- `2026-11-25-daily-balance-web.md`: 홈 큰 카드(타이머, SVG 시계·코인), 어제의 결과 띠, `/today`, `/today/[date]`, 포인트 내역의 새 유형 라벨, sitemap, `SCR-HOME-001`·`SCR-TODAY-001`
- `2026-11-25-daily-balance-cms.md`: 오늘의 게임 메뉴(앞뒤 2주, 예약·변경·취소)
- 서버 Task 9·10의 응답 필드가 두 계획의 입력이다.
