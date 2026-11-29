#!/usr/bin/env tsx
/**
 * Claim-swap gate (docs/CLAIM-SWAP.md). Reads the own / foreign0 / foreign1 runs of
 * assay-evidence-eval and applies the frozen rule. No network.
 *
 *   npm run claim-gate
 */

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const FLOW = '.claude/hillclimb/argument-evidence'
const PREFIX = (() => {
  const i = process.argv.indexOf('--prefix')
  return i !== -1 ? process.argv[i + 1] : 'claimswap'
})()

// Frozen in docs/CLAIM-SWAP.md before any live call. Do not edit after a run.
const PAIR_THRESHOLD = 17 // of 20 pairs, own > foreign strictly
const FOREIGN_MAX_GRADE = 1.0 // mean 0..3 grade of foreign cells

type Row = { prompt_id: string; status: string; score?: number; label: number; stated_claim?: string }
const readJsonl = <T>(p: string): T[] =>
  existsSync(p) ? readFileSync(p, 'utf-8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as T) : []

function grades(arm: string): Map<string, number> {
  const by = new Map<string, number[]>()
  for (const r of readJsonl<Row>(join(FLOW, `${PREFIX}-${arm}`, 'results.jsonl'))) {
    if (r.status !== 'ok' || r.score === undefined) continue
    by.set(r.prompt_id, [...(by.get(r.prompt_id) ?? []), 3 * r.score])
  }
  return new Map([...by].map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length]))
}

const ids = Object.keys(JSON.parse(readFileSync(join(FLOW, 'claims.json'), 'utf-8')))
const labels = new Map(readJsonl<{ prompt_id: string; label: number }>(join(FLOW, 'labels.claude.jsonl')).map((l) => [l.prompt_id, l.label]))
const own = grades('own'), f0 = grades('foreign0'), f1 = grades('foreign1')
const f2 = (x: number | undefined) => (x === undefined ? 'n/a' : x.toFixed(2))

console.log(`claim-swap gate · own ${own.size}/${ids.length} · foreign0 ${f0.size}/${ids.length} · foreign1 ${f1.size}/${ids.length} scored`)
if (own.size === 0 || f0.size === 0 || f1.size === 0) {
  console.log('gate: UNEVALUABLE — an arm has no scored rows; check its errors.jsonl')
  process.exit(1)
}

let pass = 0
const foreign: number[] = []
console.log(`\n${'case'.padEnd(16)}${'label'.padStart(6)}${'own'.padStart(7)}${'foreign0'.padStart(10)}${'foreign1'.padStart(10)}`)
for (const id of ids) {
  const o = own.get(id)
  for (const f of [f0.get(id), f1.get(id)]) {
    // A missing cell counts as a failed pair, as in the scramble gate.
    if (o !== undefined && f !== undefined && o > f) pass++
    if (f !== undefined) foreign.push(f)
  }
  console.log(`${id.padEnd(16)}${String(labels.get(id)).padStart(6)}${f2(o).padStart(7)}${f2(f0.get(id)).padStart(10)}${f2(f1.get(id)).padStart(10)}`)
}
const pairs = 2 * ids.length
const fMean = foreign.reduce((a, b) => a + b, 0) / Math.max(1, foreign.length)
const oVals = ids.map((id) => own.get(id)).filter((x): x is number => x !== undefined)
const oMean = oVals.reduce((a, b) => a + b, 0) / Math.max(1, oVals.length)
const okPairs = pass >= PAIR_THRESHOLD, okGrade = foreign.length === pairs && fMean <= FOREIGN_MAX_GRADE
console.log(`\nown mean grade ${oMean.toFixed(2)} · foreign mean grade ${fMean.toFixed(2)} (${foreign.length}/${pairs} cells)`)
console.log(`gate: own > foreign on ${pass}/${pairs} (need ≥ ${PAIR_THRESHOLD}) ${okPairs ? 'ok' : 'no'} · foreign mean ≤ ${FOREIGN_MAX_GRADE} ${okGrade ? 'ok' : 'no'} · ${okPairs && okGrade ? 'PASS' : 'FAIL'}`)
