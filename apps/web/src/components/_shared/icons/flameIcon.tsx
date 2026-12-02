interface FlameIconProps {
  className?: string
  size?: number
}

// 불꽃 아이콘(연속 참여) — 색은 currentColor를 따른다
export default function FlameIcon({ className, size = 14 }: FlameIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M12 3c.6 3.4 5.2 5.4 5.2 10.2a5.2 5.2 0 0 1-10.4 0c0-2.2 1-3.6 2.2-4.8.2 1.4.9 2.3 1.8 2.7C10.4 8.2 10.8 5.4 12 3Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  )
}
