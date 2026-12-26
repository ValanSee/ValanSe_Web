/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 백엔드 API 주소 (예: https://valanserver.store/dev-server) */
  readonly VITE_API_BASE_URL: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
