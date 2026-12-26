import type { Meta, StoryObj } from '@storybook/nextjs'
import { buildNotificationSettingsView } from '@/lib/push/settingsModel'
import { NotificationSettingsView } from './notificationSettings'

const meta = {
  title: 'Pages/Settings/NotificationSettings',
  component: NotificationSettingsView,
  parameters: { nextjs: { appDirectory: true } },
  args: { onToggle: () => {} },
} satisfies Meta<typeof NotificationSettingsView>

export default meta
type Story = StoryObj<typeof meta>

export const Member: Story = {
  args: {
    view: buildNotificationSettingsView({
      isApp: true,
      isMember: true,
      hasToken: true,
      permission: 'granted',
      settings: { daily: true, comment: true, reply: false },
    }),
  },
}

export const Guest: Story = {
  args: {
    view: buildNotificationSettingsView({
      isApp: true,
      isMember: false,
      hasToken: true,
      permission: 'granted',
      settings: { daily: false },
    }),
  },
}

export const PermissionDenied: Story = {
  args: {
    view: buildNotificationSettingsView({
      isApp: true,
      isMember: true,
      hasToken: true,
      permission: 'denied',
      settings: { daily: true, comment: true, reply: true },
    }),
  },
}

export const NotInApp: Story = {
  args: {
    view: buildNotificationSettingsView({
      isApp: false,
      isMember: false,
      hasToken: false,
      permission: null,
      settings: null,
    }),
  },
}
