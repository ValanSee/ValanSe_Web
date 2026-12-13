import { CATEGORIES } from '@/constants/category'
import type { VoteCategory } from '@/types/_shared/vote'

// 글쓰기 폼 임시저장 (localStorage). 직접 로그아웃·탈퇴 때만 authThunks 에서 지운다 (세션 만료 재로그인 때는 살림).
export const CREATE_DRAFT_KEY = 'valanse:create-draft'

export type CreateDraft = {
  title: string
  category: VoteCategory | null
  options: string[]
  content: string
}

const isEmptyDraft = (d: CreateDraft) =>
  d.category === null &&
  d.title.trim() === '' &&
  d.content.trim() === '' &&
  d.options.every((o) => o.trim() === '')

const isValidDraft = (v: unknown): v is CreateDraft => {
  if (typeof v !== 'object' || v === null) return false
  const d = v as Record<string, unknown>
  if (typeof d.title !== 'string' || typeof d.content !== 'string') return false
  if (
    !Array.isArray(d.options) ||
    d.options.length < 2 ||
    d.options.length > 4 ||
    !d.options.every((o) => typeof o === 'string')
  ) {
    return false
  }
  if (d.category !== null) {
    const params: string[] = CATEGORIES.map((c) => c.param)
    if (typeof d.category !== 'string' || !params.includes(d.category)) {
      return false
    }
  }
  return true
}

export function loadCreateDraft(): CreateDraft | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(CREATE_DRAFT_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!isValidDraft(parsed) || isEmptyDraft(parsed)) return null
    return parsed
  } catch {
    return null
  }
}

export function clearCreateDraft(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(CREATE_DRAFT_KEY)
  } catch {
    // 저장소를 못 다루면 무시
  }
}

export function saveCreateDraft(d: CreateDraft): void {
  if (typeof window === 'undefined') return
  try {
    if (isEmptyDraft(d)) {
      window.localStorage.removeItem(CREATE_DRAFT_KEY)
      return
    }
    window.localStorage.setItem(CREATE_DRAFT_KEY, JSON.stringify(d))
  } catch {
    // 용량 초과·차단 등은 무시
  }
}
