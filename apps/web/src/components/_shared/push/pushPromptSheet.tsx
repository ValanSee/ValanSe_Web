'use client'

import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'

export interface PushPromptSheetProps {
  open: boolean
  title: string
  /** 제목 아래 한 줄 설명 (선택) */
  description?: string
  /** [받기] 처리 중이면 버튼을 잠근다 */
  busy?: boolean
  onAccept: () => void
  /** [나중에] · X · 바깥 탭 공통 */
  onLater: () => void
}

/** 알림 권한 안내 바텀시트 (문구는 호출부가 정한다) */
export function PushPromptSheet({
  open,
  title,
  description,
  busy = false,
  onAccept,
  onLater,
}: PushPromptSheetProps) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onLater()}>
      <SheetContent
        side="bottom"
        // 설명이 없으면 Radix 의 description 경고를 끈다
        {...(description ? {} : { 'aria-describedby': undefined })}
        className="mx-auto max-w-xl rounded-t-[20px] bg-card px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-6 motion-reduce:animate-none motion-reduce:duration-0 lg:bottom-1/2 lg:translate-y-1/2 lg:rounded-[20px] lg:border"
      >
        <SheetHeader className="text-left">
          <SheetTitle>{title}</SheetTitle>
          {description ? (
            <SheetDescription>{description}</SheetDescription>
          ) : null}
        </SheetHeader>
        <div className="mt-5 flex gap-2">
          <Button
            variant="ghost"
            size="l"
            className="flex-1"
            disabled={busy}
            onClick={onLater}
          >
            나중에
          </Button>
          <Button
            size="l"
            className="flex-1"
            loading={busy}
            disabled={busy}
            onClick={onAccept}
          >
            받기
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
