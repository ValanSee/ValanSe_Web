# 출석 체크·연속 참여 — 서버 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 회원 출석(하루 1회, +1P, 7일마다 +5P, 한 달 개근 +20P)과 오늘의 밸런스 연속 참여 보상(3일 +5P, 7일 +10P와 칭호, 30일 +30P와 칭호)을 서버에 구현하고 조회 API를 제공한다.

**Architecture:** 출석은 새 `attendance` 테이블에 기록하고, 연속 참여는 기존 `daily_vote_participation`의 날짜에서 계산한다. 보상 지급 이력은 `streak_reward`에 남겨 중복을 막는다. 연속 일수 계산은 순수 함수(`StreakCalculator`)로 분리한다. 포인트·칭호 지급은 예외가 날 경로를 미리 걸러 호출자 트랜잭션을 깨지 않게 한다.

**Tech Stack:** Spring Boot, JPA, Flyway(MySQL 8), JUnit5 + Mockito, H2(통합 테스트)

**Spec:** `ValanSe_Web/docs/superpowers/specs/2026-11-29-attendance-streak-design.md` (브랜치 `docs/attendance-streak-spec`)

**작업 저장소:** `ValanSe_Server-attendance` 워크트리, 브랜치 `feat/attendance-streak` (origin/dev 7d8c0b8 기준). PR base는 `dev`.

## Global Constraints

- 날짜는 KST: `LocalDate.now(clock)` (`Clock` = Asia/Seoul). JVM·DB 시각은 UTC. 인자 없는 `now()` 금지.
- 포인트: `ATTENDANCE` 1, `ATTENDANCE_WEEK` 5, `ATTENDANCE_MONTH` 20, `DAILY_STREAK_3` 5, `DAILY_STREAK_7` 10, `DAILY_STREAK_30` 30.
- 출석 주간 보너스: 연속 출석 일수가 7의 배수인 날. 한 달 개근: 그 달 1일~말일 모두 출석, 말일 출석 시 지급. 둘이 겹치면 둘 다 지급.
- 연속 참여 보상: 연속 일수가 정확히 3, 7, 30인 날. 30일 이후에도 계속 센다. 칭호: 7일 `STREAK_DAILY_VOTE_7`, 30일 `STREAK_DAILY_VOTE_30` (이미 있으면 다시 주지 않음).
- 연속 참여의 "참여한 날" = 그 날짜에 `daily_vote_participation` 행이 하나라도 있음. 보상 계산은 그날 **첫 참여 행이 생길 때만** 한다.
- 표시용 현재 연속: 기준일에 기록이 있으면 기준일부터, 없으면 기준일-1부터 거꾸로 센다. 최근 40일만 읽는다.
- 지급 자격: `DailyVotePointEligibility.canReceive(member)` 재사용. 자격 없으면 기록은 남기고 포인트 0, 칭호 없음.
- 예외로 트랜잭션을 깨지 않는다: `givePoint`는 자격 통과 후에만, `streak_reward`·칭호는 존재 확인 후 insert. catch로 삼키지 않는다.
- 이미 출석한 날 `POST /attendance`는 오류 없이 현재 상태 반환.
- 마이그레이션 `V19`. Lombok 필드에 대문자가 연달아 오면 `@Column(name=...)`와 `@JsonProperty`를 명시한다.
- 칭호 시드: `ACHIEVEMENT`, price 0, tier `BASIC`, active true. 이름 "꾸준한 밸런서" / "밸런스 개근상", requirement_text "오늘의 밸런스 7일 연속 참여" / "오늘의 밸런스 30일 연속 참여".

## Review Focus

1. **같은 날 출석 연타** → 행 1개, +1P 1회, 보너스 중복 없음. 테스트: Task 5 `같은날_두번_출석해도_한번만_지급된다`
2. **자정 직후 출석** (KST 00:00:05 = UTC 전날 15:00) → 새 날짜로 기록. 테스트: Task 5 `출석_날짜는_KST_기준이다`
3. **그날 게임 교체 후 두 번째 참여** → 연속 보상 재계산 없음. 테스트: Task 6 `같은날_두번째_참여행은_보상을_다시_계산하지_않는다`
4. **연속이 끊겼다 다시 30일** → 포인트는 다시, 칭호는 한 번만. 테스트: Task 6 `다시_30일을_채우면_포인트만_다시_받는다`
5. **자격 없는 회원(프로필 없음)의 7일 달성** → point 0 기록, 칭호 없음, 투표 성공. 테스트: Task 6 `프로필이_없는_회원은_보상_0이고_칭호가_없다`

---

### Task 1: 스키마·엔티티·리포지토리·칭호 시드

**Files:**
- Create: `src/main/resources/db/migration/V19__add_attendance_and_streak_reward.sql`
- Create: `domain/Attendance.java`, `domain/StreakReward.java`, `domain/enums/StreakRewardKind.java` (`ATTENDANCE_WEEK, ATTENDANCE_MONTH, DAILY_VOTE_3, DAILY_VOTE_7, DAILY_VOTE_30`)
- Create: `repository/AttendanceRepository.java`, `repository/StreakRewardRepository.java`
- Modify: `repository/TitleRepository.java` (`Optional<Title> findByCode(String code)`), `repository/DailyVoteParticipationRepository.java`
- Test: `src/test/java/com/valanse/valanse/migration/AttendanceStreakMigrationTest.java` (Testcontainers, 기존 방식), `src/test/java/com/valanse/valanse/domain/AttendanceStreakColumnMappingTest.java` (H2, `DailyVoteColumnMappingTest`와 같은 방식)

**Interfaces:**
- Produces:
  - `Attendance { Long id; Member member; LocalDate attendDate; int point; LocalDateTime createdAt }`, 테이블 `attendance(id, member_id FK CASCADE, attend_date, point, created_at, UNIQUE(member_id, attend_date))`
  - `StreakReward { Long id; Member member; StreakRewardKind kind; LocalDate achievedDate; int point; Long titleId; LocalDateTime createdAt }`, 테이블 `streak_reward(..., UNIQUE(member_id, kind, achieved_date))`
  - `AttendanceRepository`: `boolean existsByMember_IdAndAttendDate(Long, LocalDate)`, `List<LocalDate>` 조회 `findAttendDatesBetween(Long memberId, LocalDate from, LocalDate to)` (JPQL `select a.attendDate ... order by a.attendDate desc`)
  - `StreakRewardRepository`: `boolean existsByMember_IdAndKindAndAchievedDate(Long, StreakRewardKind, LocalDate)`
  - `DailyVoteParticipationRepository`: `List<LocalDate> findDistinctVoteDatesBetween(Long memberId, LocalDate from, LocalDate to)` (JPQL `select distinct p.voteDate ... where p.member.id = :memberId ... order by p.voteDate desc`), `long countByVoteDateAndMember_Id(LocalDate, Long)`
  - 칭호 2개 시드 (Global Constraints 값, `WHERE NOT EXISTS` 멱등)

- [ ] **Step 1: 테스트** — 마이그레이션: `출석_테이블이_생성된다`, `같은_날_출석은_중복_거부`, `같은_날_같은_보상은_중복_거부`, `연속_참여_칭호_2개가_시드된다`. 매핑: 두 엔티티의 물리 컬럼명이 V19와 정확히 같음
- [ ] **Step 2: 실패 확인** — `./gradlew test --offline --tests '*AttendanceStreak*'` (Docker 없으면 마이그레이션 테스트는 Docker 오류로 실패하는 것이 기준선)
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인** — 매핑 테스트 PASS, 전체 스위트는 `*MigrationTest` 외 새 실패 없음
- [ ] **Step 5: 커밋** — `feat : 출석·연속 보상 테이블과 칭호 시드 추가`

### Task 2: 포인트 유형

**Files:**
- Modify: `domain/enums/PointType.java`, `service/PointService/PointServiceImpl.java` (상수, `givePoint` switch, `getPointTypeDescription` switch)
- Test: `service/PointService/PointServiceImplTest.java`

**Interfaces:**
- Produces: `PointType.ATTENDANCE, ATTENDANCE_WEEK, ATTENDANCE_MONTH, DAILY_STREAK_3, DAILY_STREAK_7, DAILY_STREAK_30` (금액은 Global Constraints). 설명: "출석", "출석 7일 보너스", "출석 한 달 개근", "오늘의 밸런스 3일 연속", "오늘의 밸런스 7일 연속", "오늘의 밸런스 30일 연속"

- [ ] **Step 1: 테스트** — 6개 유형 각각의 지급액(`addPointAtomically` 인자)과 설명 문구
- [ ] **Step 2~4: 실패 → 구현 → 통과**
- [ ] **Step 5: 커밋** — `feat : 출석·연속 참여 포인트 유형 추가`

### Task 3: 연속 일수 계산기

**Files:**
- Create: `service/StreakService/StreakCalculator.java` (상태 없는 `@Component` 또는 static 유틸)
- Test: `service/StreakService/StreakCalculatorTest.java` (순수 단위 테스트)

**Interfaces:**
- Produces:
  - `int streakEndingAt(Collection<LocalDate> dates, LocalDate end)`: `end`부터 하루씩 거꾸로 `dates`에 있는 동안 센다. `end`가 없으면 0
  - `int currentStreak(Collection<LocalDate> dates, LocalDate today)`: `dates`에 `today`가 있으면 `streakEndingAt(dates, today)`, 없으면 `streakEndingAt(dates, today.minusDays(1))`
  - `boolean isMonthPerfect(Collection<LocalDate> dates, LocalDate anyDayInMonth, LocalDate upTo)`: 그 달 1일부터 `upTo`까지 하루도 빠짐없이 있음

- [ ] **Step 1: 테스트** — `연속_3일`, `중간에_빠지면_끊긴다`, `오늘_기록이_없으면_어제부터_센다`, `어제도_없으면_0`, `달을_넘어_이어진다`(11-30, 12-01), `한달_개근_판정`(11월 30일 모두 → true, 하루 빠짐 → false, 월중 시작 → false)
- [ ] **Step 2~4**
- [ ] **Step 5: 커밋** — `feat : 연속 일수 계산기 추가`

### Task 4: 칭호 자동 지급

**Files:**
- Create: `service/TitleService/TitleGrantService.java`
- Modify: `repository/MemberProfileTitleRepository.java` (필요하면 `boolean existsByMemberProfile_IdAndTitle_Id(Long, Long)`)
- Test: `service/TitleService/TitleGrantServiceTest.java` (Mockito)

**Interfaces:**
- Produces: `Optional<Title> grantIfAbsent(Member member, String titleCode)`: 프로필이 없거나 봇이거나 탈퇴했으면 empty. 칭호가 없거나 비활성이면 empty(로그 warn). 이미 보유하면 empty. 아니면 `member_profile_title` insert(`equipped=false`, `acquiredAt = LocalDateTime.now(clock.withZone(UTC))`) 후 칭호 반환. 예외를 던지지 않는다.

- [ ] **Step 1: 테스트** — `처음이면_칭호를_부여한다`, `이미_있으면_다시_주지_않는다`, `프로필이_없으면_주지_않는다`, `봇이면_주지_않는다`, `칭호_코드가_없으면_빈값`
- [ ] **Step 2~4**
- [ ] **Step 5: 커밋** — `feat : 업적 칭호 자동 지급 서비스 추가`

### Task 5: 출석 서비스와 API

**Files:**
- Create: `service/StreakService/AttendanceService.java` (+ `Impl`), `controller/AttendanceController.java`
- Create: `dto/Attendance/AttendanceStatusResponse.java`, `dto/Attendance/AttendanceRewardResponse.java`
- Test: `service/StreakService/AttendanceServiceImplTest.java` (Mockito), `controller/AttendanceControllerTest.java` (H2 + MockMvc)

**Interfaces:**
- Consumes: Task 1 리포지토리, Task 2 포인트, Task 3 계산기, `DailyVotePointEligibility`, `Clock`
- Produces:
  - `AttendanceStatusResponse { boolean attendedToday; int currentStreak; NextBonus nextBonus{int day; int point}; boolean monthPerfectPossible; List<String> days(yyyy-MM-dd, 내림차순) ; AttendanceRewardResponse reward(POST에서만, 아니면 null) }`
  - `AttendanceRewardResponse { int point; List<Bonus{String kind; int point}> bonuses }`
  - `GET /attendance/me?from=&to=` (기본 to=오늘, from=오늘-13, 최대 62일), `POST /attendance`
  - `nextBonus`: 다음 7의 배수까지 남은 연속 일수 기준. 예) 현재 6 → `{day: 7, point: 5}`
  - `monthPerfectPossible`: 이번 달 1일부터 어제까지 모두 출석했음(오늘이 1일이면 true)
  - `int attendanceStreak(Long memberId)`는 웹 홈 등에서 쓰지 않으므로 공개하지 않는다

- [ ] **Step 1: 테스트** — 서비스: `첫_출석은_1포인트`, `같은날_두번_출석해도_한번만_지급된다`, `연속_7일째_주간보너스`, `14일째도_주간보너스`, `말일에_개근이면_월간보너스`, `주간과_월간이_겹치면_둘다`, `자격이_없으면_기록은_남고_0포인트`, `출석_날짜는_KST_기준이다`(clock `2026-11-29T15:00:05Z` → `2026-11-30`). 컨트롤러: `비로그인은_401_또는_403`, `출석_후_상태가_반영된다`, `기간이_62일을_넘으면_400`
- [ ] **Step 2~4**
- [ ] **Step 5: 커밋** — `feat : 출석 체크 API 추가`

### Task 6: 오늘의 밸런스 연속 참여 보상과 응답

**Files:**
- Create: `service/StreakService/DailyVoteStreakService.java`
- Create: `dto/DailyVote/DailyVoteStreak.java` (`record DailyVoteStreak(int current, boolean participatedToday, Next next, List<StreakRewardItem> rewarded)`, `Next(int day, int point, String titleName)`, `StreakRewardItem(String kind, int point, String titleName)`)
- Modify: `service/DailyVoteService/DailyVoteParticipationServiceImpl.java` (`participate`), `dto/DailyVote/DailyVoteStatus.java` (필드 `streak` 추가), `service/VoteService/VoteServiceImpl.java` (`handleDailyVote`에서 streak 채움), `dto/DailyVote/DailyVoteTodayResponse.java` + `DailyVoteQueryService` (`myStreak` 추가)
- Test: `service/StreakService/DailyVoteStreakServiceTest.java` (Mockito), `VoteServiceImplDailyTest` 보강, `DailyVoteControllerTest` 보강, `dto/DailyVoteStatusJsonFieldTest` 보강

**Interfaces:**
- Consumes: Task 1~4, `DailyVotePointEligibility`
- Produces:
  - `List<StreakRewardItem> onFirstParticipation(Member member, LocalDate date)`: 그날 연속 일수 n을 계산(`streakEndingAt`, 최근 40일)해서 3/7/30이면 `streak_reward`가 없을 때만 insert하고 지급(자격 있으면 포인트, 7·30은 `grantIfAbsent`). 받은 보상 목록 반환
  - `DailyVoteStreak status(Long memberId, LocalDate today, List<StreakRewardItem> rewardedNow)`: `current = currentStreak(...)`, `next` = 다음 단계(3→7→30, 30 이후는 null)
  - `participate`: 참여 행 저장 **전에** `countByVoteDateAndMember_Id(date, memberId) == 0`이면 "그날 첫 참여"로 표시하고, 저장·포인트 지급 후 `onFirstParticipation` 호출. 결과는 `DailyVoteReward`와 함께 돌려줄 수 있게 반환 타입을 넓히거나(예: `ParticipationResult(DailyVoteReward reward, List<StreakRewardItem> streakRewards)`) 서비스에 별도 메서드를 둔다 (빌더 선택, 기존 테스트 유지)
  - 투표 응답 `daily.streak` = `status(...)`, 오늘 게임이 아니면 `daily` 자체가 null(기존과 같음)
  - `GET /daily-votes/today`의 `myStreak` (로그인 시만, 아니면 null): `status(memberId, today, List.of())`

- [ ] **Step 1: 테스트** — `3일째_첫참여면_5포인트`, `7일째는_10포인트와_칭호`, `30일째는_30포인트와_칭호`, `같은날_두번째_참여행은_보상을_다시_계산하지_않는다`, `다시_30일을_채우면_포인트만_다시_받는다`(칭호 `grantIfAbsent`가 empty → 포인트만), `프로필이_없는_회원은_보상_0이고_칭호가_없다`(streak_reward point 0 행), `응답_daily_streak_JSON_키`(`daily.streak.current`, `daily.streak.next.day`, `daily.streak.rewarded[0].kind`), `today_응답에_myStreak`(로그인/비로그인)
- [ ] **Step 2~4** — 회귀: `VoteServiceImplTest`, `VoteServiceImplDailyTest`, `VoteControllerTest`, `DailyVoteControllerTest` 모두 PASS
- [ ] **Step 5: 커밋** — `feat : 오늘의 밸런스 연속 참여 보상과 응답 추가`
