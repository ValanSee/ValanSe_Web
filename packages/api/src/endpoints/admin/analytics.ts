import { authApi as api } from '../../client'
import type { MauResponse } from '../../types/admin/analytics'

export async function fetchMau(yearMonth: string): Promise<MauResponse> {
  const res = await api.get<MauResponse>('/admin/analytics/mau', {
    params: { yearMonth },
  })
  return res.data
}
