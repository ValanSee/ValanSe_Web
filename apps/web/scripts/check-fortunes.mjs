// 운세 문구 개수 검증: MBTI 16유형 × 30개, 중복 없음
// 실행: pnpm --filter valanse-web exec node scripts/check-fortunes.mjs
/* global URL, Buffer, console, process */
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const src = readFileSync(
  new URL('../src/constants/fortunes.ts', import.meta.url),
  'utf8',
)
const { outputText } = ts.transpileModule(src, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2020,
  },
})
const { FORTUNES, MBTI_TYPES } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputText).toString('base64')
)

let bad = 0
if (MBTI_TYPES.length !== 16) {
  console.error(`MBTI ${MBTI_TYPES.length}종 (16종이어야 함)`)
  bad++
}
for (const t of MBTI_TYPES) {
  const lines = FORTUNES[t] ?? []
  if (lines.length !== 30) {
    console.error(`${t}: ${lines.length}개 (30개여야 함)`)
    bad++
  }
  if (new Set(lines).size !== lines.length) {
    console.error(`${t}: 중복 문구`)
    bad++
  }
}
if (bad) process.exit(1)
console.log(`OK: ${MBTI_TYPES.length} x 30 = ${MBTI_TYPES.length * 30}`)
