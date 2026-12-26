const KST_OFFSET_MS = 9 * 60 * 60 * 1000

/** ISO 시각을 한국 날짜 `YYYY.MM.DD` 로. 해석 못 하면 지금 날짜 */
function formatKstDate(iso: string): string {
  const ms = Date.parse(iso)
  const base = Number.isNaN(ms) ? Date.now() : ms
  return new Date(base + KST_OFFSET_MS)
    .toISOString()
    .slice(0, 10)
    .replace(/-/g, '.')
}

/** 매일 알림 수신 동의·거부 결과 토스트 문구 (changedAt 은 서버 dailyChangedAt) */
export function buildConsentToast(enabled: boolean, changedAt: string): string {
  const date = formatKstDate(changedAt)
  return enabled
    ? `${date} 발란세 매일 알림 수신에 동의했어요`
    : `${date} 발란세 매일 알림 수신을 거부했어요`
}
