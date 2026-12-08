# 주간 포인트 랭킹 — 서버 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 이번 주(KST 월요일 시작) 활동 포인트 상위 20명과 내 순위를 조회하고, 매주 월요일 지난주 1~3등에게 100/50/30P와 칭호를 지급한다.
**Architecture:** `point_history`를 네이티브 쿼리로 주간 집계(60초 메모리 캐시). 정산은 `weekly_ranking_settlement`(주별 완료 표시) + `weekly_ranking_result`(1~3등 스냅샷)에 기록하고 ShedLock 스케줄러로 돌린다.
**Tech Stack:** Spring Boot, JPA, Flyway(MySQL 8), JUnit5 + Mockito, H2
**Spec:** `ValanSe_Web/docs/superpowers/specs/2026-12-05-weekly-ranking-design.md` (브랜치 `docs/weekly-ranking-spec`)
**작업:** `ValanSe_Server` 새 워크트리, 브랜치 `feat/weekly-ranking` (origin/dev 기준), PR base `dev`.

## Global Constraints
- 주 경계: `LocalDate.now(clock)`의 그 주 월요일(KST) 00:00 ~ 다음 월요일 00:00, 조회는 UTC로 변환(`created_at`은 UTC).
- 포함 PointType(이름 문자열): ATTENDANCE, ATTENDANCE_WEEK, ATTENDANCE_MONTH, DAILY_VOTE, DAILY_WIN, DAILY_TIE, DAILY_STREAK_3, DAILY_STREAK_7, DAILY_STREAK_30, POST_CREATE, COMMENT_CREATE, POST_VOTED, HOT_ISSUE. 제외: SIGN_UP, WEEKLY_RANK_1/2/3, TITLE_PURCHASE. 상수 하나로 관리.
- `amount > 0`만. 봇(`is_bot`)·탈퇴(`deleted_at`)·프로필 없음 제외.
- 정렬: 합계 DESC, 그 주 마지막 적립 시각 ASC, member_id ASC.
- 보상: 1위 100P `WEEKLY_RANK_1`, 2위 50P `WEEKLY_RANK_2`, 3위 30P `WEEKLY_RANK_3`. 칭호 code `WEEKLY_RANK_1/2/3`, 이름 "주간 1위/2위/3위", ACHIEVEMENT, price 0, tier BASIC, active true, requirement_text "주간 포인트 랭킹 1위/2위/3위".
- 정산: 지난주 한 주만, `weekly_ranking_settlement`에 행이 없을 때만, 한 트랜잭션, 자격 사전 확인(`DailyVotePointEligibility.canReceive`), catch 금지.
- 스케줄: 정산 `0 5 0 * * MON`, 안전망 매시 `0 10 * * * *`, zone Asia/Seoul, 같은 락 `weeklyRankingSettle`, 프로퍼티 prefix `weekly-ranking.`, enabled 기본 true.
- 마이그레이션 `V21`(머지 직전 재확인). enum 컬럼은 `@JdbcTypeCode(SqlTypes.VARCHAR)`, 대문자 연속 필드는 `@Column(name)`·`@JsonProperty` 명시.
- 캐시: 상위 20 목록, 주 시작일 키, 60초, `ConcurrentHashMap` + 만료 시각. 내 순위는 캐시하지 않음.

## Review Focus
1. **랭킹 보상이 새 주 합계에 섞임** → 제외. 테스트: T2 `랭킹_보상은_주간_합계에서_제외된다`
2. **주 경계** (KST 월요일 00:00:00 직전/직후 적립) → 올바른 주. 테스트: T2 `월요일_0시_경계는_KST_기준`
3. **정산 두 번** → 두 번째는 아무것도 안 함. 테스트: T3 `이미_정산된_주는_건너뛴다`
4. **활동자 0~2명인 주** → 있는 만큼만 기록하고 완료 표시, 매시 재시도 없음. 테스트: T3 `활동자가_2명이면_2명만_보상하고_완료`
5. **비로그인 조회** → `me = null`, 200. 테스트: T4 `비로그인도_랭킹을_조회한다`

---

### Task 1: 스키마·엔티티·포인트 유형·칭호 시드
**Files:** `V21__add_weekly_ranking.sql`(weekly_ranking_settlement, weekly_ranking_result, point_history 인덱스 `(created_at, member_id)`, 칭호 3개 시드), `domain/WeeklyRankingSettlement.java`, `domain/WeeklyRankingResult.java`, 리포지토리 2개, `PointType` 3개 + `PointServiceImpl` 금액·설명("주간 랭킹 1위" 등); 테스트: 마이그레이션 테스트(Testcontainers), 컬럼 매핑 테스트(H2), PointServiceImplTest 보강
- `weekly_ranking_result(id, week_start DATE, ranking INT, member_id NULL FK SET NULL, nickname_snapshot VARCHAR(50), points BIGINT, reward_point INT, title_id BIGINT NULL, created_at, UNIQUE(week_start, ranking))`
- `weekly_ranking_settlement(week_start DATE PK, settled_at DATETIME(6))`
- [ ] 테스트 → 실패 → 구현 → 통과 → 커밋 `feat : 주간 랭킹 테이블·포인트 유형·칭호 시드 추가`

### Task 2: 주간 집계 쿼리와 캐시
**Files:** `service/RankingService/WeeklyRankingCalculator.java`(주 경계·UTC 변환), `repository/WeeklyRankingQueryRepository.java`(네이티브), `service/RankingService/WeeklyRankingQueryService.java`; 테스트: H2 통합 `WeeklyRankingQueryRepositoryTest`, 단위 테스트
**Produces:** `WeekRange range(LocalDate today)` (`weekStart`, `weekEnd`, `startUtc`, `endUtc`, `endsAt` OffsetDateTime KST), `List<RankRow> top(WeekRange, int limit)`, `Optional<RankRow> rankOf(WeekRange, long memberId)` (`RankRow(rank, memberId, nickname, titleName, points)`), 캐시는 `top`에만
- 테스트: `랭킹_보상은_주간_합계에서_제외된다`, `가입_보너스는_제외된다`, `봇과_탈퇴회원은_제외된다`, `동점이면_먼저_도달한_사람이_위`, `월요일_0시_경계는_KST_기준`, `장착_칭호_이름이_나온다`(미장착 null), `이번주_0P_회원은_rankOf가_비어있다`, `캐시는_60초_동안_같은_결과`(Clock 고정)
- [ ] … → 커밋 `feat : 주간 포인트 랭킹 집계 추가`

### Task 3: 주간 정산과 스케줄러·알림
**Files:** `service/RankingService/WeeklyRankingSettlementService.java`, `WeeklyRankingScheduler.java`, `common/config/WeeklyRankingProperties.java`, 알림 이벤트(`WeeklyRankingEvent` SETTLED/FAILED) + `DiscordWebhookClient` 오버로드 + 리스너
**Produces:** `Optional<List<WeeklyRankingResult>> settle(LocalDate weekStart)`(이미 정산이면 empty)
- 테스트: `지난주_1~3등에게_100_50_30P와_칭호`, `이미_정산된_주는_건너뛴다`, `활동자가_2명이면_2명만_보상하고_완료`, `활동자가_없으면_완료_표시만`, `정산시점에_탈퇴한_회원은_빠지고_다음순위가_올라온다`, `안전망은_지난주만_본다`, 스케줄러 enabled=false 무동작
- [ ] … → 커밋 `feat : 주간 랭킹 정산과 스케줄러 추가`

### Task 4: 랭킹 API
**Files:** `controller/RankingController.java`, DTO, `SecurityConfig`(`GET /rankings/**` permitAll)
**Produces:** `GET /rankings/weekly` → `{ weekStart, weekEnd, endsAt, top: [{rank, nickname, titleName, points}], me: {rank, points} | null }` (내가 0P면 `me = {rank: null, points: 0}` — 로그인했는데 순위 없음), `GET /rankings/weekly/last` → `{ weekStart, winners: [{rank, nickname, points, rewardPoint}] }`(정산 전이면 winners 빈 배열)
- 테스트: `비로그인도_랭킹을_조회한다`, `로그인하면_내_순위가_담긴다`, `로그인_0P면_rank_null`, `지난주_결과`, JSON 키 확인
- [ ] … → 커밋 `feat : 주간 랭킹 조회 API 추가`
