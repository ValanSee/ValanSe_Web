interface AlarmClockIconProps {
  className?: string
  size?: number
}

// 자명종 아이콘 — 색은 currentColor를 따른다(노랑 배경 text-brand-black, 보라 배경 text-primary-foreground)
export default function AlarmClockIcon({ className, size = 14 }: AlarmClockIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path d="M4.2 6.2 7 3.6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <path d="M19.8 6.2 17 3.6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <circle cx="12" cy="13" r="7.6" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path d="M7.6 20.2 6.4 21.6M16.4 20.2l1.2 1.4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M12 9.2V13l2.6 1.6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  )
}
