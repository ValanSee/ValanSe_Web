/** 닉네임만 필수. 성별·나이·MBTI 는 선택 입력이라 비어 있으면 null (App Store 5.1.1(v)) */
export type Profile = {
  nickname: string
  gender: Gender | null
  age: Age | null
  mbtiIe: mbtiIe | null
  mbtiTf: mbtiTf | null
  mbti: MBTI | null
  role: UserRole
}

export type Gender = 'FEMALE' | 'MALE'

export type Age = 'TEN' | 'TWENTY' | 'THIRTY' | 'OVER_FORTY'

export type mbtiIe = 'I' | 'E'
export type mbtiNs = 'N' | 'S'
export type mbtiTf = 'T' | 'F'
export type mbtiPj = 'P' | 'J'

export type MBTI =
  | 'ISTJ'
  | 'ISTP'
  | 'ISFJ'
  | 'ISFP'
  | 'INTJ'
  | 'INTP'
  | 'INFJ'
  | 'INFP'
  | 'ESTJ'
  | 'ESTP'
  | 'ESFJ'
  | 'ESFP'
  | 'ENTJ'
  | 'ENTP'
  | 'ENFJ'
  | 'ENFP'

export type UserRole = 'USER' | 'ADMIN'
