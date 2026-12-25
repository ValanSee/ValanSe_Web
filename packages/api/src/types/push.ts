/** 푸시 알림 설정. comment · reply 는 회원에게만 내려온다 */
export type PushSettings = {
  daily: boolean
  comment?: boolean
  reply?: boolean
}

/** 설정 변경 요청 (바꿀 항목만 보낸다) */
export type PushSettingsPatch = Partial<PushSettings>

/** 설정 변경 응답. dailyChangedAt 은 daily 가 바뀐 경우의 ISO(+09:00) 시각, 아니면 null */
export type PushSettingsUpdated = PushSettings & {
  dailyChangedAt: string | null
}

/** 앱 브리지가 알려주는 플랫폼 */
export type PushPlatform = 'android' | 'ios'
