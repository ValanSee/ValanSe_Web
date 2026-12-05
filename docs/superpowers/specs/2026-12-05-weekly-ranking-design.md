# 주간 포인트 랭킹 설계

- 작성일: 2026-12-05 · 범위: 서버(`ValanSe_Server`), 웹(`apps/web`)
- 단계: "매일 들어오게 만들기" 후속 5개 중 ③ (①출석·연속 참여, ②MBTI 운세는 운영 반영 완료)

## 1. 의도와 이유
DailyVS의 포인트 랭킹처럼 남과 비교하는 재미로 다시 들어오게 만든다. 누적 순위는 오래된 회원이 계속 위에 있어 새 회원의 동기부여가 약하므로, **매주 새로 시작하는 주간 랭킹**으로 누구나 1등을 노릴 수 있게 한다. 지난주 1~3등에게 앱 안 보상을 줘서 다음 주에도 돌아오게 한다.

## 2. 목표 / 비목표 / 실패 조건
- 목표: 이번 주 번 포인트 상위 20명과 내 순위를 본다. 매주 월요일에 지난주 1~3등에게 포인트와 칭호가 자동 지급된다.
- 비목표: 누적·월간 랭킹, 실물 경품, 부정 적립 탐지(경품이 생기면 그때), 친구 랭킹.
- 실패 조건: 정산이 두 번 돌아 보상이 중복 지급된다 / 주 경계가 KST 월요일 0시가 아니다 / 봇이 순위에 보인다 / 랭킹 조회가 홈을 느리게 한다 / 개인정보(이메일 등)가 노출된다.

## 3. 제약
- 포인트 기록: `point_history(member_id, amount, type, remaining_point, created_at)`, `created_at`은 **UTC**. 인덱스는 `member_id`만 있음.
- 날짜·주 경계는 서버 `Clock`(Asia/Seoul) 기준으로 계산해 UTC로 바꿔 조회한다(오늘의 밸런스 trending과 같은 방식).
- 포인트 지급 `PointServiceImpl.givePoint(memberId, type)`, 칭호 지급 `TitleGrantService.grantIfAbsent(member, code)`(① 작업에서 추가, 예외 없음).
- 스케줄러는 `@Scheduled` + `@SchedulerLock`, 디스코드 알림은 기존 이벤트 패턴(`DailyVoteEvent`처럼).
- enum 컬럼은 `@Enumerated(STRING)` + `@JdbcTypeCode(SqlTypes.VARCHAR)` (운영 스키마 검증, 담당자 d8a2d42).
- 최신 마이그레이션은 `V20` → 이번은 `V21` (머지 직전 재확인).
- 웹: 토큰만, 이모지 금지(SVG), 홈은 `(public)` ISR(로그인 의존 내용은 마운트 후), 화면 명세 동기화.

## 4. 접근법
| 방식 | 결과 |
|---|---|
| **조회 시 `point_history` 주간 합계 + 1분 캐시, 월요일 정산 스냅샷** | **선택**: 포인트 지급 경로를 건드리지 않고, 기록에서 계산해 숫자가 어긋나지 않음 |
| 포인트 지급 때마다 주간 점수 테이블 증분 | 탈락: 모든 `givePoint` 경로 수정, 동시성·롤백으로 어긋날 위험 |
| 매시간 미리 계산 저장 | 탈락: 최대 1시간 늦은 순위 |

## 5. 정해진 것
- 기준: **이번 주(KST 월요일 0시 ~ 다음 월요일 0시)에 번 포인트** 합계. `amount > 0`만 합산(칭호 구매 등 사용은 빼지 않음).
- 제외: 봇(`member.is_bot`), 탈퇴 회원(`deleted_at` 있음), 프로필 없는 회원.
- 동점: 합계가 같으면 **그 합계에 먼저 도달한 사람**(그 주 마지막 적립 시각이 빠른 사람)이 위.
- 표시: 상위 20명(순위, 닉네임, 장착 칭호, 주간 포인트) + 내 순위(로그인 시, 20위 밖이어도 맨 아래 고정. 이번 주 0P면 "아직 순위 없음"). 이메일·ID는 노출하지 않는다.
- 보상(지난주 1~3등, 매주 월요일 정산): 포인트 1위 100P · 2위 50P · 3위 30P, 고정 칭호 "주간 1위" / "주간 2위" / "주간 3위"(`ACHIEVEMENT`, 이미 있으면 다시 주지 않음).
- 위치: `/ranking` 페이지, 홈 작은 카드(이번 주 1~3위 + 내 순위, 오늘의 밸런스·운세 카드 아래), 마이페이지 메뉴.

## 6. 설계안 (빌더 참고)
### 6.1 데이터 (`V21`)
```
weekly_ranking_result
  id           PK
  week_start   DATE            -- KST 월요일
  ranking      INT             -- 1~3
  member_id    FK member ON DELETE SET NULL (NULL 허용)
  nickname_snapshot VARCHAR(50)
  points       BIGINT          -- 그 주 번 포인트
  reward_point INT             -- 실제 지급 (자격 없으면 0)
  title_id     BIGINT NULL
  created_at
  UNIQUE (week_start, ranking)

point_history 인덱스 추가: (created_at, member_id)
title 시드 3개: WEEKLY_RANK_1/2/3, ACHIEVEMENT, price 0, tier BASIC, active true,
  이름 "주간 1위"/"주간 2위"/"주간 3위", requirement_text "주간 포인트 랭킹 1위" 등
PointType: WEEKLY_RANK_1(100), WEEKLY_RANK_2(50), WEEKLY_RANK_3(30)
```
### 6.2 흐름
- **조회**: `RankingQueryService.weekly(weekStart, memberIdOrNull)` — JPQL/네이티브로 `SUM(amount)`, `MAX(created_at)` GROUP BY member (봇·탈퇴·프로필 없음 제외) ORDER BY 합계 DESC, 마지막 적립 ASC, member_id ASC. 상위 20 + (로그인 시) 내 순위·합계. 상위 20 목록은 주 단위 키로 1분 메모리 캐시(`@Cacheable` 또는 간단한 Caffeine/ConcurrentMap — 프로젝트에 있는 것 사용), 내 순위는 캐시하지 않거나 같은 집계에서 계산.
- **정산**: 월요일 00:05 KST 스케줄러(`@SchedulerLock weeklyRankingSettle`) + 매시 안전망(이번 주 이전에 미정산 주가 있으면 정산). 지난주 상위 3명을 `weekly_ranking_result`에 insert(유니크로 멱등, 이미 있으면 건너뜀) 후 자격 있으면 `givePoint`, `grantIfAbsent`. 디스코드 알림(정산 결과/실패).
### 6.3 API
- `GET /rankings/weekly` (공개, 로그인 시 `me` 포함): `{ weekStart, weekEnd, endsAt, top: [{rank, nickname, titleName, points}], me: {rank, points} | null }`
- `GET /rankings/weekly/last` (공개): 지난주 1~3등 스냅샷 `{ weekStart, winners: [{rank, nickname, points, rewardPoint}] }` — 랭킹 페이지 상단 "지난주 1·2·3등" 표시용
### 6.4 웹
- `/ranking` 페이지 (`(public)`, 로그인 시 내 순위), 홈 작은 랭킹 카드, 마이페이지 메뉴 `주간 랭킹`, `SCR-RANKING-001` + `SCR-HOME-001`·`SCR-MY-001` 갱신
- "N일 남음"은 `endsAt` 기준

## 7. 세부 규칙 (빌더 검토 후 결정)
- **집계 대상 포인트 (사용자 결정)**: 활동으로 번 포인트만. 포함 = `ATTENDANCE`, `ATTENDANCE_WEEK`, `ATTENDANCE_MONTH`, `DAILY_VOTE`, `DAILY_WIN`, `DAILY_TIE`, `DAILY_STREAK_3/7/30`, `POST_CREATE`, `COMMENT_CREATE`, `POST_VOTED`, `HOT_ISSUE`. 제외 = `SIGN_UP`, `WEEKLY_RANK_1/2/3`(랭킹 보상), `TITLE_PURCHASE`(사용). 포함 목록을 코드 상수 하나로 둔다(새 PointType이 생기면 명시적으로 추가해야 랭킹에 반영).
- **집계 쿼리**: 네이티브 쿼리로 `type IN (...)`·`amount > 0`을 문자열로 거른다(알 수 없는 과거 type 값이 있어도 enum 매핑으로 깨지지 않게).
- **정산 완료 기록**: `weekly_ranking_settlement(week_start DATE PK, settled_at)`를 추가한다. 정산은 이 행이 없을 때만 돌고, 활동자가 3명 미만이거나 0명인 주도 행을 남겨 끝낸다(매시 재시도 방지). `/rankings/weekly/last`의 winners는 0~3명.
- **소급 범위**: 정산·안전망은 **지난주 한 주만** 본다. 최초 배포 시 과거 주 소급 없음.
- **정산 시점 자격**: 정산 때 순위를 다시 계산한다(봇·탈퇴·프로필 없음 제외). 그사이 탈퇴한 사람은 빠지고 다음 순위가 올라온다. `reward_point`는 실제 지급액(자격 있으면 100/50/30).
- **트랜잭션**: 정산은 한 트랜잭션. 자격 사전 확인 후 `givePoint`, `grantIfAbsent`(예외 없음). catch로 삼키지 않는다. 실패하면 롤백되고 디스코드 실패 알림 후 다음 안전망에서 재시도.
- **칭호 미장착**: `titleName = null`, 웹은 칭호를 숨긴다. 닉네임은 `member_profile.nickname`.
- **캐시**: 서버에 캐시 라이브러리가 없으므로 상위 20 목록을 주 시작일 키로 60초 메모리 캐시(인스턴스별 최대 1분 차이 허용). 내 순위는 캐시하지 않는다.
- **시각**: `point_history.created_at`은 UTC(운영 JVM UTC, #344). 주 경계는 `Clock`(Asia/Seoul)로 계산해 UTC로 변환한다.

## 8. 빌더에게 맡김
- 캐시 구현 방식(프로젝트에 이미 있는 것 우선), API·DTO 이름
- 홈 카드 세부 디자인(토큰만), 랭킹 리스트 스타일
- 지난주 결과를 홈 카드에도 보여 줄지(기본: 랭킹 페이지만)

### 8-1. 입상 축하 팝업 (사용자 결정 12-05)
- **계약**: `GET /rankings/weekly/last` → `{ weekStart, winners: [...], me: { rank, points, rewardPoint } | null }`. `me` 는 비로그인·비입상·정산 전이면 null. 로그인이면 authApi, 아니면 publicApi. 서버 SSR(`getLastWeekWinnersServer`)은 비로그인이라 me 는 null.
- **노출**: 홈, 로그인 사용자만, 마운트 후 한 번 조회. `me` 가 있고 `localStorage['rankingRewardSeen'] !== weekStart` 일 때만 하단 시트로 연다. 닫기·`칭호 장착하러 가기`(→ `/my/titles`) 어느 쪽이든 키에 weekStart 를 저장. 로그아웃(`clearTokens`) 때 키도 지운다.
- **문구**: 제목 `지난주 {rank}위!`, 본문 `+{rewardPoint}P와 칭호 '주간 {rank}위'를 받았어요`(보상 0P 면 `+…P와` 생략), 보조 `지난주 {points}P를 모았어요`, 버튼 `칭호 장착하러 가기` / `닫기`. 순위 배지는 `RankBadge`.
- **출석 시트와 순서**: 겹치지 않는다. 오늘 출석 시트가 뜰 수 있으면(미출석) 시트가 닫힌 뒤 0.4초 후, 아니면 진입 0.8초 뒤.
