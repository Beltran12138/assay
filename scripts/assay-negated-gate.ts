#!/usr/bin/env tsx
/**
 * Negated-claim gate (docs/NEGATED-CLAIM.md): own claim vs an opposite-stance claim on the
 * same topic, body unchanged. No network.   npm run negated-gate
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const FLOW = '.claude/hillclimb/argument-evidence'
// Frozen in docs/NEGATED-CLAIM.md before any live call. Do not edit after a run.
const PAIR_THRESHOLD = 9 // of 10, own > negated strictly
const NEGATED_MAX_GRADE = 1.0

type Row = { prompt_id: string; status: string; score?: number }
const readJsonl = <T>(p: string): T[] =>
  existsSync(p) ? readFileSync(p, 'utf-8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as T) : []
function grades(variant: string): Map<string, number> {
  const by = new Map<string, number[]>()
  for (const r of readJsonl<Row>(join(FLOW, variant, 'results.jsonl')))
    if (r.status === 'ok' && r.score !== undefined) by.set(r.prompt_id, [...(by.get(r.prompt_id) ?? []), 3 * r.score])
  return new Map([...by].map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length]))
}
const claims = JSON.parse(readFileSync(join(FLOW, 'claims.json'), 'utf-8')) as Record<string, { claim: string; negated: string }>
const ids = Object.keys(claims)
const own = grades('negswap-own'), neg = grades('negswap-negated')
console.log(`negated-claim gate · own ${own.size}/${ids.length} · negated ${neg.size}/${ids.length} scored`)
if (own.size === 0 || neg.size === 0) {
  console.log('gate: UNEVALUABLE — an arm has no scored rows; check its errors.jsonl')
  process.exit(1)
}
let pass = 0
const nv: number[] = []
for (const id of ids) {
  const o = own.get(id), n = neg.get(id)
  if (o !== undefined && n !== undefined && o > n) pass++
  if (n !== undefined) nv.push(n)
  console.log(`${id.padEnd(16)} own ${o?.toFixed(2) ?? 'n/a'} (${claims[id].claim}) · negated ${n?.toFixed(2) ?? 'n/a'} (${claims[id].negated})`)
}
const nMean = nv.reduce((a, b) => a + b, 0) / Math.max(1, nv.length)
const okP = pass >= PAIR_THRESHOLD, okG = nv.length === ids.length && nMean <= NEGATED_MAX_GRADE
console.log(`\nnegated mean grade ${nMean.toFixed(2)} (${nv.length}/${ids.length} cells)`)
console.log(`gate: own > negated on ${pass}/${ids.length} (need ≥ ${PAIR_THRESHOLD}) ${okP ? 'ok' : 'no'} · negated mean ≤ ${NEGATED_MAX_GRADE} ${okG ? 'ok' : 'no'} · ${okP && okG ? 'PASS' : 'FAIL'}`)
