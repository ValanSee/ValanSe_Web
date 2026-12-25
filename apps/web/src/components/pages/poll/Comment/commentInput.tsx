'use client'
import { useState } from 'react'
import { usePathname } from 'next/navigation'
import { IconButton } from '@/components/ui/iconButton'
import { createComment } from '@/api/comment/commentApi'
import { getAccessToken } from '@/utils/tokenUtils'
import { useGoToLogin } from '@/hooks/utils/useGoToLogin'
import { trackEvent } from '@/lib/analytics'
import { notifyPushPromptTrigger } from '@/lib/push/promptEvents'

interface CommentInputProps {
  voteId: number | string
  parentId?: number | null
  onCommentCreated?: () => void
  placeholder?: string
  postLoginReturnPath?: string
}

export default function CommentInput({
  voteId,
  parentId,
  onCommentCreated,
  placeholder = '댓글을 남겨보세요',
  postLoginReturnPath,
}: CommentInputProps) {
  const goToLogin = useGoToLogin()
  const pathname = usePathname()
  const [content, setContent] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const canSubmit = content.trim() && !isSubmitting

  const handleSubmit = async () => {
    if (!canSubmit) return
    if (!getAccessToken()) {
      goToLogin(postLoginReturnPath ?? pathname)
      return
    }
    try {
      setIsSubmitting(true)
      await createComment(voteId, content.trim(), parentId)
      trackEvent('comment', {
        vote_id: Number(voteId),
        is_reply: Boolean(parentId),
      })
      notifyPushPromptTrigger('write')
      setContent('')
      onCommentCreated?.()
    } catch (e) {
      console.error('댓글 작성 실패:', e)
      alert('댓글 작성에 실패했습니다.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  return (
    <div className="border-t border-brand-gray-75 bg-card px-4 py-3 lg:border-t-0">
      <div className="mx-auto flex max-w-xl items-center gap-2 lg:max-w-none">
        <input
          type="text"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={handleKey}
          placeholder={placeholder}
          disabled={isSubmitting}
          className="typo-label-02 flex-1 rounded-xl bg-brand-gray-50 px-4 py-3 text-foreground outline-none placeholder:text-brand-gray-100 focus:ring-2 focus:ring-primary"
        />
        <IconButton
          icon="wpf:sent"
          label="댓글 전송"
          variant="primary"
          size="md"
          shape="square"
          onClick={handleSubmit}
          disabled={!canSubmit}
          loading={isSubmitting}
        />
      </div>
    </div>
  )
}
