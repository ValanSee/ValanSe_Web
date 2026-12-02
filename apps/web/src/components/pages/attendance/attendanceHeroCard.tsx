import FlameIcon from '@/components/_shared/icons/flameIcon'
import PointCoinIcon from '@/components/_shared/icons/pointCoinIcon'
import StampIcon from '@/components/_shared/icons/stampIcon'
import { cn } from '@/lib/utils'
import type { AttendanceStatus } from '@/types/attendance'
import {
  bonusLine,
  REWARD_GUIDE,
  rewardLine,
  baseAttendancePoint,
  streakHeadline,
  streakProgress,
} from './attendanceCopy'

interface Props {
  status: AttendanceStatus
  onAttend: () => void
  /** 출석 요청 중 — 버튼 비활성 */
  attending: boolean
}

/**
 * 출석 페이지 상단 보라 카드 (시안 C안).
 * 지금 연속 출석 N일째 + 다음 주간 보너스까지 진행 막대 + 보상 안내 + 출석하기 버튼 + 이번 출석 보상.
 */
export default function AttendanceHeroCard({
  status,
  onAttend,
  attending,
}: Props) {
  const { attendedToday, currentStreak, nextBonus, reward } = status
  const progress = streakProgress(status)
  const totalLine = reward ? rewardLine(baseAttendancePoint(reward)) : null
  const bonusLines = (reward?.bonuses ?? [])
    .map((b) => bonusLine(b, currentStreak))
    .filter((line): line is string => line !== null)

  const headline = (
    <>
      <p className="typo-body-c-02 inline-flex items-center gap-1 text-primary-foreground/90">
        <FlameIcon size={14} />
        지금 연속 출석
      </p>
      <p className="typo-heading-01 mt-1 tabular-nums text-primary-foreground">
        {streakHeadline(currentStreak)}
      </p>
    </>
  )

  const progressBar = (
    <div
      role="progressbar"
      aria-label="다음 보너스까지"
      aria-valuemin={0}
      aria-valuemax={nextBonus?.day ?? currentStreak}
      aria-valuenow={currentStreak}
      aria-valuetext={
        nextBonus ? `${currentStreak}/${nextBonus.day}일` : `${currentStreak}일`
      }
      className="mt-3 h-2 overflow-hidden rounded-full bg-primary-foreground/30"
    >
      <span
        className="block h-full rounded-full bg-brand-yellow-300 transition-[width] duration-500"
        style={{ width: `${progress}%` }}
      />
    </div>
  )

  const guide = (
    <ul className="typo-body-c-03 mt-1.5 flex justify-between text-primary-foreground/85">
      {REWARD_GUIDE.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  )

  const button = (
    <button
      type="button"
      onClick={onAttend}
      disabled={attendedToday || attending}
      aria-busy={attending}
      className={cn(
        'typo-title-03 mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-card py-3.5 text-primary transition-opacity',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow-300 focus-visible:ring-offset-2 focus-visible:ring-offset-primary',
        !attendedToday && 'active:opacity-80',
        attending && 'opacity-70',
      )}
    >
      {attendedToday ? (
        <>
          <StampIcon size={18} />
          오늘 출석 완료
        </>
      ) : (
        <>
          출석하기
          <span className="typo-label-01 opacity-80">+1P</span>
        </>
      )}
    </button>
  )

  const rewards = (totalLine || bonusLines.length > 0) && (
    <div
      role="status"
      className="mt-3 flex flex-wrap justify-center gap-1.5 duration-500 animate-in fade-in slide-in-from-bottom-1"
    >
      {totalLine && (
        <span className="typo-label-01 inline-flex items-center gap-1 rounded-full bg-card py-1 pl-2 pr-3 text-primary">
          <PointCoinIcon size={14} />
          {totalLine}
        </span>
      )}
      {bonusLines.map((line) => (
        <span
          key={line}
          className="typo-label-01 rounded-full bg-brand-yellow-300 px-3 py-1 text-brand-black"
        >
          {line}
        </span>
      ))}
    </div>
  )

  return (
    <section
      aria-label="연속 출석"
      className="bg-hero-trending rounded-2xl p-4 pt-5 text-center shadow-[0_0_4px_rgba(0,0,0,0.08)]"
    >
      {headline}
      {progressBar}
      {guide}
      {button}
      {rewards}
    </section>
  )
}
