import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import aitDevtools from '@apps-in-toss/devtools/unplugin'

export default defineConfig({
  // aitDevtools: 로컬 브라우저에서 앱인토스 환경을 흉내낸다 (우하단 AIT 버튼)
  plugins: [aitDevtools.vite(), react()],
  server: { port: 5173 },
})
