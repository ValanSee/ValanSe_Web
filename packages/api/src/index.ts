// 클라이언트 설정 · 인스턴스. 요청 함수와 타입은 하위 경로로 가져온다
// 예) import { voteOption } from '@valanse/api/endpoints/votes'
export {
  configureApi,
  getApiConfig,
  getAccessToken,
  publicApi,
  authApi,
  reissue,
  type ApiConfig,
} from './client'
