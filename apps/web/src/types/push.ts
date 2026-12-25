/** 앱 브리지가 `nativePush` 이벤트의 detail 로 전달하는 값 */
export type PushDetail =
  | { kind: 'token'; token: string; platform: 'android' | 'ios' }
  | { kind: 'status'; permission: 'granted' | 'denied' | 'undetermined' }
