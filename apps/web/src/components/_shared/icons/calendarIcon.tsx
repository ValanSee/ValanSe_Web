interface CalendarIconProps {
  className?: string
  size?: number
}

// 달력 아이콘(출석 페이지 진입) — 색은 currentColor를 따른다
export default function CalendarIcon({ className, size = 14 }: CalendarIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M8 2.8v4.4M16 2.8v4.4M3.5 10.8h17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
