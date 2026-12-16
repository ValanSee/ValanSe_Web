import { NextResponse } from 'next/server'
import { Redis } from '@upstash/redis'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Upstash 무료 DB 는 오래 쓰지 않으면 아카이브된다. 행사가 없는 기간에도 하루 1번 쓰기를 남긴다
const KEEPALIVE_KEY = 'event:keepalive'
const KEEPALIVE_TTL_SECONDS = 60 * 60 * 24 * 2

/**
 * GET /api/cron/redis-keepalive — 행사 투표 Redis(lib/event/store.ts)가 아카이브되지 않게 키 하나를 쓴다.
 * Vercel Cron(vercel.json) 이 하루 1회 호출하며, Authorization: Bearer {CRON_SECRET} 로 인증한다.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    return NextResponse.json(
      { error: 'CRON_SECRET 이 설정되지 않았습니다' },
      { status: 503 },
    )
  }
  if (req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL
  const token =
    process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) {
    return NextResponse.json(
      { error: 'Redis 환경변수가 없습니다' },
      { status: 503 },
    )
  }

  try {
    const redis = new Redis({ url, token })
    await redis.set(KEEPALIVE_KEY, new Date().toISOString(), {
      ex: KEEPALIVE_TTL_SECONDS,
    })
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[redis-keepalive] failed:', e)
    return NextResponse.json({ error: 'redis write failed' }, { status: 502 })
  }
}
