import { defineConfig } from '@apps-in-toss/web-framework/config'

export default defineConfig({
  // 콘솔에 등록한 appName 과 같아야 업로드된다 (intoss://valanse)
  appName: 'valanse',
  permissions: [],
  // 앱인토스 내비게이션 바 필수 (자체 뒤로가기 · 로고 금지), 라이트 모드만 허용
  navigationBar: {
    withBackButton: true,
    withHomeButton: true,
    withTitle: true,
    theme: 'light',
  },
  webView: {},
  webBundleDir: 'dist',
})
