# 출석 체크와 오늘의 밸런스 연속 참여 설계

- 작성일: 2026-11-29
- 범위: 서버(`ValanSe_Server`), 웹(`apps/web`)
- 단계: "매일 들어오게 만들기" 후속 작업 5개 중 첫 번째 (순서: ①출석·연속 참여 → ②MBTI 운세 → ③포인트 랭킹 → ④비회원 투표 → ⑤푸시)
- 선행: 오늘의 밸런스 A단계 (`2026-11-25-daily-balance-design.md`, 운영 반영 완료)

## 1. 의도와 이유

오늘의 밸런스로 "매일 볼 거리"는 생겼지만, "매일 안 오면 손해"인 장치가 약하다. DailyVS처럼 매일 들르게 하려고 두 가지를 더한다.

- **출석 체크**: 가볍게 매일 들르는 습관. 문턱이 낮고 보상은 작다.
- **오늘의 밸런스 연속 참여**: "매일 한 판"이라는 핵심 습관. 문턱이 높고 보상은 크다.

출석은 들어오게 만들고, 연속 참여는 들어온 김에 한 판 하게 만든다.

## 2. 목표 / 비목표 / 실패 조건

**목표**
- 회원이 출석 페이지에서 "출석하기"를 눌러 하루 한 번 출석하고, 연속 출석과 이번 달 기록을 본다.
- 오늘의 밸런스 카드와 출석 페이지에서 오늘의 밸런스 연속 참여 일수와 다음 보상까지 남은 날을 본다.
- 보상 단계에 도달하면 포인트와 칭호가 자동으로 지급된다.

**비목표**
- 비회원 출석·연속 기록 (④비회원 투표에서 다룸)
- 연속 기록 보호권 같은 끊김 완화 장치
- 출석·연속 알림 (⑤푸시에서 다룸)
- 랭킹 (③에서 다룸)

**실패 조건**
- 같은 날 출석 포인트나 같은 단계 보상을 두 번 받을 수 있다.
- 날짜 경계가 한국 시간 0시가 아니다.
- 연속 일수가 실제 기록과 다르게 보인다.
- 오늘의 밸런스 투표가 연속 보상 처리 때문에 실패하거나 느려진다.

## 3. 제약

- 날짜는 모두 KST: 서버 `Clock`(Asia/Seoul) + `LocalDate.now(clock)`. JVM·DB 시각은 UTC다.
- 포인트: `PointServiceImpl.givePoint(memberId, PointType)`, 지급 자격은 `DailyVotePointEligibility`(봇·탈퇴·프로필 없음 제외)를 재사용한다. 기록 포인트 = 실제 지급 포인트.
- 오늘의 밸런스 참여 기록: `daily_vote_participation(vote_date, vote_id, member_id, participation_point …)`. 그날 도중 게임이 교체되면 같은 날짜에 행이 2개일 수 있다.
- 칭호: `title`(code, name, tier, acquisition_type `ACHIEVEMENT` 등, price, active), `member_profile_title`(profile, title, equipped, acquired_at, 유니크 profile+title). 자동 지급 로직은 지금 없다.
- 마이그레이션: 최신이 `V18` → 이번은 `V19`.
- 웹: 디자인 토큰 규칙(`[#HEX]` 금지), 화면 명세 동기화(AGENTS.md §0~4), 홈은 `(public)` ISR이다.
- 시안: icons-bundle 워크트리의 `.superpowers/brainstorm/56570-1795915527/content/attendance-layout.html` C안

## 4. 접근법

| 방식 | 내용 | 결과 |
|---|---|---|
| **1. 출석 기록만 새로 만들고, 연속 참여는 기존 참여 기록에서 계산** | `attendance(member, date)`를 추가한다. 연속 참여는 `daily_vote_participation`에서 거꾸로 센다 | **선택** |
| 2. 범용 활동 일자 테이블 | 출석과 오늘의 게임 참여를 한 테이블에 기록 | 탈락: 참여 기록이 이중으로 생겨 교체·취소 때 어긋날 수 있고, 확장성은 지금 쓸 곳이 없음 |
| 3. 프로필에 연속 일수 숫자만 저장 | 조회가 빠름 | 탈락: 달력에는 날짜별 기록이 필요하고, 숫자가 틀어지기 쉬움 |

## 5. 정해진 것

### 5.1 출석
- 출석 페이지의 **"출석하기" 버튼을 직접 눌러야** 출석한다. 자동 출석은 없다.
- 회원만 대상이다. 하루 기준은 KST 0시다.
- 보상
  - 매일 +1P
  - 연속 출석 7일째 +5P (7, 14, 21… 7일마다)
  - 한 달(1일~말일)을 빠짐없이 채우면 그 달 말일 출석 때 +20P
- 하루라도 빠지면 연속은 0부터 다시 시작한다.

### 5.2 오늘의 밸런스 연속 참여
- "참여한 날" = 그날(KST) 오늘의 밸런스에 참여 기록이 생긴 날 (`daily_vote_participation`에 그 날짜 행이 있음). 그날 도중 게임이 교체돼 행이 2개여도 하루로 센다.
- 보상
  - 3일 연속 +5P, 7일 +10P, 30일 +30P
  - 7일에 칭호 "꾸준한 밸런서", 30일에 칭호 "밸런스 개근상" 자동 지급 (이름은 확정 전 예시)
- 30일 이후에도 연속 일수는 계속 센다. 30일 보상은 **연속 구간당 한 번**이고, 끊겼다가 다시 30일을 채우면 포인트는 다시 받는다. 칭호는 이미 있으면 다시 주지 않는다.
- 하루라도 빠지면 0부터 다시 시작한다.

### 5.3 화면 (C안)
- **출석 페이지** (`/attendance`, 로그인 필요)
  - 상단 보라 카드: "지금 연속 출석 N일째", 다음 보상까지의 진행 막대, 보상 안내(1일 +1P · 7일 +5P · 한 달 +20P), "출석하기 +1P" 버튼 (출석 후 "오늘 출석 완료")
  - 아래: 최근 2주 달력. 출석한 날 도장, 빠진 날 점선, 오늘 강조, 다음 보너스 날에 "+5" 표시
  - 맨 아래: "오늘의 밸런스도 하고 가기 ›"(홈으로) + 오늘의 밸런스 연속 참여 "N일 연속"
- **들어가는 곳**: 홈 상단 헤더 아이콘(달력 SVG, 오늘 미출석이면 점 표시), 마이페이지 메뉴
- **오늘의 밸런스 카드**: "N일 연속 · 다음 보상까지 M일" 표시. 투표로 연속이 이어지거나 보상을 받으면 칩에 반영
- 🔥·✔ 같은 이모지 대신 SVG 아이콘을 쓴다 (불꽃, 도장, 달력)

## 6. 설계안 (빌더 참고)

### 6.1 데이터 (`V19`)
```
attendance
  id            PK
  member_id     FK member ON DELETE CASCADE
  attend_date   DATE            -- KST 날짜
  point         INT             -- 실제 지급한 출석 포인트 (보너스 제외)
  created_at
  UNIQUE (member_id, attend_date)

streak_reward
  id            PK
  member_id     FK member ON DELETE CASCADE
  kind          VARCHAR(30)     -- ATTENDANCE_WEEK, ATTENDANCE_MONTH, DAILY_VOTE_3, DAILY_VOTE_7, DAILY_VOTE_30
  achieved_date DATE            -- 보상 단계에 도달한 KST 날짜
  point         INT             -- 실제 지급 포인트
  title_id      BIGINT NULL     -- 함께 지급한 칭호
  created_at
  UNIQUE (member_id, kind, achieved_date)   -- 같은 날 같은 보상 중복 방지

title 시드 2개: ACHIEVEMENT, price 0, code `STREAK_DAILY_VOTE_7`, `STREAK_DAILY_VOTE_30`
```
- 새 `PointType`: `ATTENDANCE`(1), `ATTENDANCE_WEEK`(5), `ATTENDANCE_MONTH`(20), `DAILY_STREAK_3`(5), `DAILY_STREAK_7`(10), `DAILY_STREAK_30`(30)

### 6.2 흐름
1. **출석** `POST /attendance`: 오늘 행이 없으면 insert(유니크) → 자격이 있으면 +1P. 이어서 연속 일수를 계산하고 7의 배수면 `ATTENDANCE_WEEK`, 오늘이 말일이고 이번 달을 다 채웠으면 `ATTENDANCE_MONTH`를 `streak_reward`에 insert한 뒤 지급한다. 이미 출석했으면 400이 아니라 현재 상태를 그대로 돌려준다(멱등).
2. **오늘의 밸런스 연속**: `DailyVoteParticipationService.participate`가 **그날 첫 참여 행을 만든 직후**(같은 트랜잭션) 연속 일수를 계산한다. 3·7·30이면 `streak_reward` insert와 포인트·칭호 지급. 유니크 위반은 이미 지급된 것으로 보고 조용히 넘긴다. 실패 조건 "투표가 실패하거나 느려진다"를 지키기 위해, 보상 처리 예외는 투표 자체를 실패시키지 않는다. 보상 처리는 같은 트랜잭션 안에서 사전 조회로 걸러내고, 유니크 위반은 `saveAndFlush` + catch 대신 "존재 여부 확인 후 insert"로 처리한다 (rollback-only 함정 회피).
3. **연속 일수 계산**: 기준일(오늘 또는 어제)부터 거꾸로 날짜 목록을 읽어 끊기기 전까지 센다. 최근 40일만 읽는다(30일 보상 + 여유).
   - 표시용 "현재 연속": 오늘 기록이 있으면 오늘부터, 없으면 어제부터 센다 (오늘 아직 안 해도 어제까지의 연속이 보이게).
4. **칭호 지급**: `TitleGrantService.grantIfAbsent(memberId, titleCode)`: 프로필에 없으면 `member_profile_title` insert(장착하지 않음). 이미 있으면 무시.

### 6.3 API (예시, 이름은 빌더가 정함)
- `GET /attendance/me?from=&to=` → `{ attendedToday, currentStreak, nextBonus: {day, point}, monthPerfectPossible, days: [date…] }` (로그인 필요)
- `POST /attendance` → 위와 같은 형태 + `reward: {point, bonuses:[{kind, point}]}`
- `GET /daily-votes/streak/me` → `{ currentStreak, participatedToday, next: {day, point, titleName?} }` 또는 `GET /daily-votes/today`의 `my`에 `streak` 추가 (빌더 선택)
- 투표 응답 `daily`에 `streak: {current, rewarded: [{kind, point, titleName?}]}` 추가 → 카드가 "3일 연속 달성 +5P"를 즉시 표시

### 6.4 웹
- `/attendance` 페이지 (`(auth)` 그룹, 로그인 필요) + `SCR-ATTENDANCE-001`
- 홈 헤더 아이콘 (오늘 미출석이면 점, 로그인 시에만 표시. 판단은 클라이언트 마운트 후)
- 마이페이지 메뉴 항목
- 오늘의 밸런스 카드에 연속 참여 표시와 달성 칩
- 새 SVG 아이콘: 불꽃, 도장(체크), 달력
- 포인트 내역 타입 라벨은 서버 `typeDescription`이 내려주므로 웹은 타입 유니온만 추가

## 7. 세부 규칙 (빌더 검토 후 결정, 작성자 판단 — 사용자 확인 대상)

- **기존 참여 이력**: 연속 참여는 기존 `daily_vote_participation` 이력을 그대로 센다(소급 지급·백필 없음). 오늘의 밸런스가 운영에 나간 지 며칠(11-27~)이라 영향이 작다. 배포 시점에 이미 3일을 넘긴 사람은 3일 보상을 건너뛸 수 있다. 출석은 기록이 없으니 0부터 시작한다.
- **보상 처리와 투표 트랜잭션**: 보상은 투표와 **같은 트랜잭션**에서 처리하되, 예외가 날 수 있는 경로를 미리 막는다. 6.2-2의 "보상 예외가 투표를 실패시키지 않는다"는 이 방식을 뜻한다.
  - 자격 확인(`DailyVotePointEligibility`)을 통과한 회원에게만 `givePoint`를 부른다. 이 경우 `givePoint`는 예외를 던지지 않는다.
  - `streak_reward`는 존재 여부를 먼저 확인하고 insert한다.
  - 칭호는 `grantIfAbsent`에서 존재 여부를 확인한다.
  - catch로 예외를 삼키는 방식은 쓰지 않는다. 보정 로직은 두지 않는다.
- **자격 없는 회원**(봇·탈퇴·프로필 없음)
  - 출석과 연속 기록은 남기고, 포인트는 0으로 기록한다.
  - 칭호는 프로필이 있어야 하므로 프로필 없는 회원은 건너뛴다. 봇에게도 주지 않는다.
  - `streak_reward` 행은 point 0으로 남긴다. 같은 보상을 다시 계산하지 않게 하기 위해서다.
- **출석 보너스가 겹치는 날**: 7의 배수 보너스와 한 달 개근 보너스는 같은 날 둘 다 준다. 한 달 개근은 그 달 1일부터 말일까지 모두 출석해야 하므로, 월중에 시작했거나 한 번이라도 빠졌으면 `monthPerfectPossible = false`다. 연속 출석은 달을 넘어 이어진다.
- **취소·교체**: 투표를 취소해도 참여 행이 남으므로 그날은 참여한 날로 센다(의도된 동작). 연속 계산과 보상은 그날 **첫 참여 행이 생길 때만** 한다. 교체 후 두 번째 행은 다시 계산하지 않는다. 정산은 참여 행을 지우지 않는다.
- **칭호 노출**: 두 칭호는 `ACHIEVEMENT`(구매 불가)로 시드한다. 칭호 목록에는 기존처럼 잠긴 칭호로 보이고, `requirement_text`에 "오늘의 밸런스 7일 연속 참여"·"오늘의 밸런스 30일 연속 참여"를 넣는다. 이름은 CMS 칭호 관리에서 바꿀 수 있다.
- **홈 출석 점**: 로그인 사용자만 마운트 후 오늘 출석 여부를 한 번 조회한다. 결과는 그날(KST) 동안 `sessionStorage`에 캐시해서 홈에 들어올 때마다 다시 부르지 않는다. 출석하면 캐시를 갱신한다.

## 8. 빌더에게 맡기는 것
- API·DTO 이름, 연속 정보를 별도 API로 둘지 기존 응답에 붙일지
- 칭호 이름·설명 문구 (예시 그대로 시작하고 운영자가 CMS 칭호 관리에서 바꿀 수 있음)
- 출석 페이지 세부 간격과 애니메이션 (도장 찍히는 효과 등)
- 달력에 보여 줄 기간 (기본: 최근 14일)
