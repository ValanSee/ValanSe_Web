interface PointCoinIconProps {
  className?: string
  size?: number
}

// 포인트 코인 아이콘 — 면 y300, 테두리 y400, P 글리프 y500 (디자인 토큰)
export default function PointCoinIcon({ className, size = 14 }: PointCoinIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="9" strokeWidth="1.6" className="fill-brand-yellow-300 stroke-brand-yellow-400" />
      <path
        d="M10 16.5V7.5h3a2.6 2.6 0 0 1 0 5.2h-3"
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-brand-yellow-500"
      />
    </svg>
  )
}
