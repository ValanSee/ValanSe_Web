import { authApi } from '../instance/authApi'
import {
  CreateMemberProfileRequest,
  FetchMemberProfileResponse,
  UpdateMemberProfileRequest,
} from './types'

export const createMemberProfile = async (
  profile: CreateMemberProfileRequest,
) => {
  try {
    await authApi.post('/member/profile', profile)
  } catch (error) {
    throw error
  }
}

export const fetchMemberProfile = async (): Promise<
  FetchMemberProfileResponse['profile']
> => {
  try {
    const response =
      await authApi.get<FetchMemberProfileResponse>('/member/profile')
    return response.data.profile
  } catch (error) {
    throw error
  }
}

export const updateMemberProfile = async (
  profile: UpdateMemberProfileRequest,
) => {
  try {
    await authApi.post('/member/profile', profile)
  } catch (error) {
    throw error
  }
}

export type UpdateProfileImageResponse = {
  profile_image_url: string
}

export const updateProfileImage = async (
  file: File,
): Promise<UpdateProfileImageResponse> => {
  try {
    const formData = new FormData()
    formData.append('file', file)
    const response = await authApi.put<UpdateProfileImageResponse>(
      '/member/profile-image',
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    )
    return response.data
  } catch (error) {
    throw error
  }
}

// TODO : 마이페이지 타입 정리
export type fetchMemberMypageResponse = {
  profile: {
    profile_image_url: string
    kakaoname: string
    email: string
    nickname: string
    /** 선택 입력이라 비어 있으면 null */
    gender: string | null
    age: string | null
    mbti: string | null
  } | null
}

export const fetchMemberMypage = async () => {
  try {
    const response =
      await authApi.get<fetchMemberMypageResponse>('/member/mypage')
    return response.data.profile
  } catch (error) {
    throw error
  }
}

// TODO : 닉네임 체크 응답 타입 정리
export const checkNickname = async (nickname: string) => {
  try {
    const response = await authApi.get<checkNicknameResponse>(
      '/member/check-nickname',
      {
        params: { nickname },
      },
    )
    return response.data
  } catch (error) {
    throw error
  }
}

interface checkNicknameResponse {
  isMeaningful: boolean
  isAvailable: boolean
  isClean: boolean
}
