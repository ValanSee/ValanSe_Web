'use client'

import { useState } from 'react'
import { isAxiosError } from 'axios'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Icon } from '@/components/ui/icon'
import { usePathname, useRouter } from 'next/navigation'
import MBTIBottomSheet from './mbtiBottomSheet'
import {
  onboardingSchema,
  type OnboardingFormValues,
} from './onboarding.schema'
import { checkNickname, createMemberProfile } from '@/api/member/member'
import {
  consumePostAuthRedirect,
  entryHrefWithRedirect,
} from '@/utils/authRedirect'
import { Age, Gender, mbtiIe, mbtiTf, Profile } from '@/types/member'
import Header from '@/components/_shared/header'
import { Button } from '@/components/ui/button'
import { TextField } from '@/components/ui/textField'
import { Popup } from '@/components/ui/popup'
import { cn } from '@/lib/utils'
import { DESKTOP_PAGE_COLUMN } from '@/constants/layout'
import { trackEvent } from '@/lib/analytics'

const genderOptions: { value: Gender; label: string }[] = [
  { value: 'MALE', label: '남성' },
  { value: 'FEMALE', label: '여성' },
]

const ageOptions: { value: Age; label: string }[] = [
  { value: 'TEN', label: '10대' },
  { value: 'TWENTY', label: '20대' },
  { value: 'THIRTY', label: '30대' },
  { value: 'OVER_FORTY', label: '40대 이상' },
]

const OnboardingPage = () => {
  const router = useRouter()
  const pathname = usePathname()

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    watch,
    formState: { isValid, isSubmitting },
  } = useForm<OnboardingFormValues>({
    resolver: zodResolver(onboardingSchema),
    mode: 'onChange',
    defaultValues: {
      nickname: '',
      nicknameVerified: false,
    },
  })

  const nickname = watch('nickname')
  const nicknameVerified = watch('nicknameVerified')
  const gender = watch('gender')
  const age = watch('age')
  const mbti = watch('mbti')

  const [nicknameMessage, setNicknameMessage] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)
  const [checkingNickname, setCheckingNickname] = useState(false)
  const [mbtiBottomSheetOpen, setMbtiBottomSheetOpen] = useState(false)
  const [submitError, setSubmitError] = useState<{
    title: string
    description?: string
    toEntry: boolean
  } | null>(null)

  const handleCheckNickname = async () => {
    const value = getValues('nickname').trim()
    if (!value) {
      setNicknameMessage({ type: 'error', text: '닉네임을 입력해주세요' })
      return
    }

    setCheckingNickname(true)
    try {
      const { isAvailable, isMeaningful, isClean } = await checkNickname(value)

      // 응답을 기다리는 사이 입력이 바뀌었으면 stale 응답이므로 무시한다.
      if (getValues('nickname').trim() !== value) return

      if (!isAvailable) {
        setValue('nicknameVerified', false, { shouldValidate: true })
        setNicknameMessage({
          type: 'error',
          text: '이미 사용 중인 닉네임이에요',
        })
        return
      }
      // 서버는 저장할 때 형식(자음·모음만 등)을 다시 검사하므로 여기서 먼저 막는다
      if (!isMeaningful) {
        setValue('nicknameVerified', false, { shouldValidate: true })
        setNicknameMessage({
          type: 'error',
          text: '의미 있는 닉네임을 입력해주세요',
        })
        return
      }
      if (!isClean) {
        setValue('nicknameVerified', false, { shouldValidate: true })
        setNicknameMessage({
          type: 'error',
          text: '사용할 수 없는 닉네임이에요',
        })
        return
      }
      setValue('nicknameVerified', true, { shouldValidate: true })
      setNicknameMessage({
        type: 'success',
        text: '사용 가능한 닉네임이에요',
      })
    } catch (e) {
      console.error('Failed to check nickname:', e)
      // 입력이 바뀐 뒤 도착한 stale 에러는 무시한다.
      if (getValues('nickname').trim() !== value) return
      setValue('nicknameVerified', false, { shouldValidate: true })
      setNicknameMessage({
        type: 'error',
        text: '닉네임 확인에 실패했어요. 다시 시도해주세요',
      })
    } finally {
      setCheckingNickname(false)
    }
  }

  const onSubmit = async (values: OnboardingFormValues) => {
    // 선택하지 않은 항목은 null 로 보낸다 (서버도 선택 입력으로 받음)
    const profile: Profile = {
      nickname: values.nickname,
      gender: values.gender ?? null,
      age: values.age ?? null,
      mbtiIe: values.mbti ? (values.mbti[0] as mbtiIe) : null,
      mbtiTf: values.mbti ? (values.mbti[2] as mbtiTf) : null,
      mbti: values.mbti ?? null,
      role: 'USER',
    }
    try {
      await createMemberProfile(profile)
      // 닉네임 · 성별 · 나이 등 프로필 값은 GA 로 보내지 않는다
      trackEvent('onboarding_complete')
      router.replace(consumePostAuthRedirect() ?? '/')
    } catch (e) {
      console.error('Failed to create member profile:', e)
      // 400(입력값 문제)은 서버 메시지를 보여주고 폼에 남아 고칠 수 있게 한다.
      // 그 외(인증 만료 등)는 확인 후 로그인 화면으로 보낸다
      const serverMessage =
        isAxiosError<{ error?: string }>(e) && e.response?.status === 400
          ? e.response.data?.error
          : undefined
      setSubmitError(
        serverMessage
          ? { title: serverMessage, toEntry: false }
          : {
              title: '회원 정보 생성에 실패했어요',
              description: '다시 로그인한 뒤 시도해주세요',
              toEntry: true,
            },
      )
    }
  }

  const closeSubmitError = () => {
    const toEntry = submitError?.toEntry
    setSubmitError(null)
    if (toEntry) router.replace(entryHrefWithRedirect(pathname))
  }

  return (
    <div className={cn('flex min-h-dvh flex-col bg-card', DESKTOP_PAGE_COLUMN)}>
      <Header showBackButton title="회원가입" />
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex flex-1 flex-col gap-8 px-5 pb-8 pt-6"
      >
        {/* 닉네임 */}
        <div className="flex flex-col gap-2">
          <div className="flex items-start gap-2">
            <TextField
              label={
                <>
                  닉네임 <span className="text-destructive">*</span>
                </>
              }
              maxLength={16}
              showCounter
              value={nickname}
              placeholder="닉네임을 입력해주세요"
              {...register('nickname', {
                onChange: () => {
                  setValue('nicknameVerified', false, { shouldValidate: true })
                  setNicknameMessage(null)
                },
              })}
            />
            {/* TextField label(24) + gap-2(8) = 32px 만큼 내려 입력 필드 상단과 맞춘다. */}
            <Button
              type="button"
              variant={nicknameVerified ? 'secondary' : 'primary'}
              size="l"
              className="mt-8 shrink-0"
              onClick={handleCheckNickname}
              disabled={
                checkingNickname || !nickname.trim() || nicknameVerified
              }
            >
              {checkingNickname
                ? '확인 중'
                : nicknameVerified
                  ? '확인 완료'
                  : '중복 확인'}
            </Button>
          </div>
          {nicknameMessage && (
            <p
              className={cn(
                'typo-body-c-02',
                nicknameMessage.type === 'success'
                  ? 'text-primary'
                  : 'text-destructive',
              )}
            >
              {nicknameMessage.text}
            </p>
          )}
        </div>

        {/* 선택 입력 안내: 아래 세 항목은 비워도 가입할 수 있다 */}
        <p className="typo-body-c-02 -mb-4 text-brand-gray-200">
          아래 정보는 선택이에요. 입력하면 투표 결과의 성별·나이·MBTI 통계에 내
          선택이 함께 집계돼요. 나중에 마이 탭의 프로필 수정에서 바꿀 수 있어요.
        </p>

        {/* 성별 (선택) */}
        <div className="flex flex-col gap-3">
          <span className="typo-title-02 text-foreground">
            성별 <OptionalMark />
          </span>
          <div className="grid grid-cols-2 gap-3">
            {genderOptions.map((opt) => (
              <label key={opt.value} className="cursor-pointer">
                <input
                  type="radio"
                  value={opt.value}
                  {...register('gender')}
                  className="peer sr-only"
                />
                <Button
                  type="button"
                  variant={gender === opt.value ? 'secondary' : 'ghost'}
                  size="l"
                  fullWidth
                  aria-pressed={gender === opt.value}
                  onClick={() =>
                    // 이미 고른 값을 다시 누르면 선택을 해제한다
                    setValue(
                      'gender',
                      gender === opt.value ? undefined : opt.value,
                      { shouldValidate: true },
                    )
                  }
                >
                  {opt.label}
                </Button>
              </label>
            ))}
          </div>
        </div>

        {/* 나이 (선택) */}
        <div className="flex flex-col gap-3">
          <span className="typo-title-02 text-foreground">
            나이 <OptionalMark />
          </span>
          <div className="grid grid-cols-2 gap-3">
            {ageOptions.map((opt) => (
              <label key={opt.value} className="cursor-pointer">
                <input
                  type="radio"
                  value={opt.value}
                  {...register('age')}
                  className="peer sr-only"
                />
                <Button
                  type="button"
                  variant={age === opt.value ? 'secondary' : 'ghost'}
                  size="l"
                  fullWidth
                  aria-pressed={age === opt.value}
                  onClick={() =>
                    setValue('age', age === opt.value ? undefined : opt.value, {
                      shouldValidate: true,
                    })
                  }
                >
                  {opt.label}
                </Button>
              </label>
            ))}
          </div>
        </div>

        {/* MBTI (선택) */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="typo-title-02 text-foreground">
              MBTI <OptionalMark />
            </span>
            {mbti && (
              <button
                type="button"
                onClick={() =>
                  setValue('mbti', undefined, { shouldValidate: true })
                }
                className="typo-body-c-02 text-brand-gray-100 underline"
              >
                선택 안 함
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setMbtiBottomSheetOpen(true)}
            className={cn(
              'typo-label-02 flex h-12 w-full items-center justify-between rounded-xl border border-brand-gray-75 bg-card px-4 py-2 text-left transition-colors hover:border-primary',
              mbti ? 'text-foreground' : 'text-brand-gray-100',
            )}
          >
            {mbti ?? 'MBTI를 선택해주세요'}
            <Icon
              icon="icon-park-solid:down-one"
              width={20}
              className="text-brand-gray-100"
              aria-hidden
            />
          </button>
        </div>
        {mbtiBottomSheetOpen && (
          <MBTIBottomSheet
            onClose={() => setMbtiBottomSheetOpen(false)}
            setMbti={(value) =>
              setValue('mbti', value, { shouldValidate: true })
            }
          />
        )}

        {/* CTA */}
        <Button
          type="submit"
          variant="primary"
          size="xl"
          fullWidth
          disabled={!isValid || isSubmitting}
          className="mt-auto"
        >
          회원가입 하기
        </Button>
      </form>

      {/* 앱 WebView 에서 시스템 alert 대신 웹 팝업으로 안내 */}
      <Popup
        open={!!submitError}
        onClose={closeSubmitError}
        variant="error"
        title={submitError?.title ?? ''}
        description={submitError?.description}
      />
    </div>
  )
}

/** 선택 입력 표시 (필수 표시 * 대신) */
function OptionalMark() {
  return <span className="typo-body-c-02 text-brand-gray-100">(선택)</span>
}

export default OnboardingPage
