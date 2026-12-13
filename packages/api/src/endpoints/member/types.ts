import type { Profile } from '../../types/member'

/** 성별·나이·MBTI 는 선택 입력이라 비우면 null 로 보낸다 */
export type CreateMemberProfileRequest = Profile

export type FetchMemberProfileResponse = {
  profile: Profile
}

export type UpdateMemberProfileRequest = CreateMemberProfileRequest
