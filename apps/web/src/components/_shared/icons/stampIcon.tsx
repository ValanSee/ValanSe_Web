interface StampIconProps {
  className?: string
  size?: number
}

// 도장(출석 체크) 아이콘 — 색은 currentColor를 따른다
export default function StampIcon({ className, size = 14 }: StampIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
      <path
        d="m7.8 12.4 3 3 5.4-6"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  )
}
