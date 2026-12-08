export type MypageData = {
  profile_image_url: string
  kakaoname: string
  email: string
  nickname: string
  /** 성별·나이·MBTI 는 선택 입력이라 비어 있으면 null */
  gender: string | null
  age: string | null
  mbti: string | null
}
