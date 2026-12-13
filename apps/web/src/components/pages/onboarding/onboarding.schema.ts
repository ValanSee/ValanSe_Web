import { z } from 'zod'
import type { Age, Gender, MBTI } from '@/types/member'

// member 타입과 값이 어긋나면 satisfies가 컴파일 단계에서 잡아준다.
const GENDER_VALUES = ['FEMALE', 'MALE'] as const satisfies readonly Gender[]

const AGE_VALUES = [
  'TEN',
  'TWENTY',
  'THIRTY',
  'OVER_FORTY',
] as const satisfies readonly Age[]

const MBTI_VALUES = [
  'ISTJ',
  'ISTP',
  'ISFJ',
  'ISFP',
  'INTJ',
  'INTP',
  'INFJ',
  'INFP',
  'ESTJ',
  'ESTP',
  'ESFJ',
  'ESFP',
  'ENTJ',
  'ENTP',
  'ENFJ',
  'ENFP',
] as const satisfies readonly MBTI[]

/**
 * 온보딩 폼의 입력값 스키마.
 * - 서버 enum 값을 그대로 폼 값으로 사용한다(라벨은 표시용 매핑).
 * - role/mbtiIe/mbtiTf 같은 파생 값은 제출 시점에 변환한다(스키마에 두지 않음).
 * - 닉네임만 필수이고, 선택하지 않은 값은 제출 시 null 로 보낸다.
 */
export const onboardingSchema = z.object({
  nickname: z.string().trim().min(1, '닉네임을 입력해주세요'),
  // 비동기 중복 확인이 통과해야만 true. 닉네임이 바뀌면 false로 리셋한다.
  // (RHF defaultValues가 false를 받을 수 있도록 literal 대신 boolean+refine 사용)
  nicknameVerified: z.boolean().refine((v) => v === true, {
    message: '닉네임 중복 확인을 해주세요',
  }),
  // 성별·나이·MBTI 는 선택 입력 (App Store 5.1.1(v): 핵심 기능에 필요 없는 개인정보를 필수로 받지 않음)
  // 성별·나이 버튼은 숨은 라디오 입력에 연결돼 있어, 아무것도 고르지 않으면 값이 undefined 가 아니라 null 이다.
  // .optional() 만 두면 null 에서 검증이 실패해 가입 버튼이 비활성으로 남는다 (12-09 App Store 재반려 원인) → nullish 로 둘 다 허용
  gender: z.enum(GENDER_VALUES).nullish(),
  age: z.enum(AGE_VALUES).nullish(),
  mbti: z.enum(MBTI_VALUES).nullish(),
})

export type OnboardingFormValues = z.infer<typeof onboardingSchema>
