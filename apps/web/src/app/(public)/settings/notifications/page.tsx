import type { Metadata } from 'next'
import NotificationSettings from '@/components/pages/settings/notificationSettings'

// 앱 안 설정 화면이라 검색에 노출하지 않는다
export const metadata: Metadata = {
  title: '알림 설정',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <NotificationSettings />
}
