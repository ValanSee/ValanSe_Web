import { authApi, getAccessToken, publicApi } from '../client'
import type {
  PushPlatform,
  PushSettings,
  PushSettingsPatch,
  PushSettingsUpdated,
} from '../types/push'

const SERVER_PLATFORM: Record<PushPlatform, 'ANDROID' | 'IOS'> = {
  android: 'ANDROID',
  ios: 'IOS',
}

/**
 * 기기 푸시 토큰 등록. 로그인 상태면 서버가 회원과 연결한다.
 * 로그인 상태면 authApi, 비회원은 publicApi 로 보낸다.
 */
export async function registerDevice(
  token: string,
  platform: PushPlatform,
  appVersion: number,
): Promise<void> {
  const client = getAccessToken() ? authApi : publicApi
  await client.put('/push/devices', {
    token,
    platform: SERVER_PLATFORM[platform],
    appVersion,
  })
}

/**
 * 로그아웃 시 기기와 회원 연결 해제.
 * 만료된 access token 은 서버 필터가 401 로 끊으므로 항상 Authorization 없이(publicApi) 보낸다.
 */
export async function unlinkDevice(token: string): Promise<void> {
  await publicApi.delete('/push/devices/member', { data: { token } })
}

/** 알림 설정 조회. 회원이면 comment · reply 포함 */
export async function getPushSettings(token: string): Promise<PushSettings> {
  const client = getAccessToken() ? authApi : publicApi
  const res = await client.get<PushSettings>('/push/settings', {
    params: { token },
  })
  return res.data
}

/** 알림 설정 변경. daily 가 바뀌면 응답에 dailyChangedAt 이 담긴다 */
export async function updatePushSettings(
  token: string,
  patch: PushSettingsPatch,
): Promise<PushSettingsUpdated> {
  const client = getAccessToken() ? authApi : publicApi
  const res = await client.put<PushSettingsUpdated>('/push/settings', {
    token,
    ...patch,
  })
  return res.data
}
