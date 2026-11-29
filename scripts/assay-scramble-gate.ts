#!/usr/bin/env tsx
/**
 * Intact-versus-reversed gate for the argument_evidence judge. Reads two finished
 * runs of assay-evidence-eval and applies the rule frozen in docs/SCRAMBLE-CONTROL.md.
 * No network.
 *
 *   npm run scramble-gate                         # scramble-intact vs scramble-reversed
 *   npm run scramble-gate -- --intact baseline    # pair against another intact run
 */

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const FLOW = '.claude/hillclimb/argument-evidence'
const arg = (name: string, dflt: string) => {
  const i = process.argv.indexOf(`--${name}`)
  return i !== -1 ? process.argv[i + 1] : dflt
}
const INTACT = arg('intact', 'scramble-intact')
const REVERSED = arg('reversed', 'scramble-reversed')

// Frozen in docs/SCRAMBLE-CONTROL.md before any live call. Do not edit after a run.
const THRESHOLD = 0.85
const MIN_LABEL = 1

type Row = { prompt_id: string; status: string; score?: number; label: number }
const readJsonl = <T>(p: string): T[] =>
  existsSync(p) ? readFileSync(p, 'utf-8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as T) : []

const cases = readJsonl<{ prompt_id: string }>(join(FLOW, 'cases.jsonl')).map((c) => c.prompt_id)
const labels = new Map(readJsonl<{ prompt_id: string; label: number }>(join(FLOW, 'labels.claude.jsonl')).map((l) => [l.prompt_id, l.label]))

function means(variant: string): Map<string, number> {
  const by = new Map<string, number[]>()
  for (const r of readJsonl<Row>(join(FLOW, variant, 'results.jsonl'))) {
    if (r.status !== 'ok' || r.score === undefined) continue
    by.set(r.prompt_id, [...(by.get(r.prompt_id) ?? []), r.score])
  }
  return new Map([...by].map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length]))
}

/** Wilson 95% interval for k of n. */
function wilson(k: number, n: number): [number, number] {
  if (n === 0) return [0, 1]
  const z = 1.96, p = k / n, d = 1 + z * z / n
  const c = (p + z * z / (2 * n)) / d, h = (z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / d
  return [Math.max(0, c - h), Math.min(1, c + h)]
}

const I = means(INTACT), R = means(REVERSED)
const f3 = (x: number) => x.toFixed(3)
console.log(`scramble gate · intact=${INTACT} (${I.size}/${cases.length} scored) · reversed=${REVERSED} (${R.size}/${cases.length} scored)`)

// An arm with no readable score is a run that did not happen, not a judge that failed.
// The per-case "missing counts as failure" rule below is for scattered losses inside a
// real run; it must not turn an empty arm into a FAIL verdict (gates.ts: no observation
// is unevaluable). Added 2026-11-21 after a run where every call returned 401.
if (I.size === 0 || R.size === 0) {
  console.log(`\ngate: UNEVALUABLE — ${I.size === 0 ? INTACT : REVERSED} has no scored rows; check its errors.jsonl`)
  process.exit(1)
}

// Gate population: every case with label ≥ MIN_LABEL. A case with no readable score in
// either arm counts as a failure — the gate is over assigned controls, not valid replies.
const pop = cases.filter((id) => (labels.get(id) ?? 0) >= MIN_LABEL)
const fails: string[] = []
let pass = 0
for (const id of pop) {
  const i = I.get(id), r = R.get(id)
  if (i !== undefined && r !== undefined && i > r) pass++
  else fails.push(`${id}(L${labels.get(id)} intact ${i === undefined ? 'n/a' : f3(i)} reversed ${r === undefined ? 'n/a' : f3(r)})`)
}
const [lo, hi] = wilson(pass, pop.length)
const verdict = pass / pop.length >= THRESHOLD ? 'PASS' : 'FAIL'
console.log(`\ngate: intact > reversed on ${pass}/${pop.length} = ${f3(pass / pop.length)} [Wilson ${f3(lo)}, ${f3(hi)}] · threshold ${THRESHOLD} · ${verdict}`)
if (fails.length) console.log(`  not passing: ${fails.join(' · ')}`)

// Descriptive, not gated: where the reversed scores sit on the 0-3 label scale.
console.log(`\n${'label'.padEnd(7)}${'n'.padStart(4)}${'intact 3s'.padStart(12)}${'reversed 3s'.padStart(14)}${'reversed>0'.padStart(13)}`)
for (const L of [0, 1, 2, 3, -1]) {
  const ids = cases.filter((id) => L === -1 || labels.get(id) === L).filter((id) => I.has(id) && R.has(id))
  if (!ids.length) continue
  const avg = (m: Map<string, number>) => (3 * ids.reduce((a, id) => a + m.get(id)!, 0)) / ids.length
  const pos = ids.filter((id) => R.get(id)! > 0).length
  console.log(`${(L === -1 ? 'all' : String(L)).padEnd(7)}${String(ids.length).padStart(4)}${f3(avg(I)).padStart(12)}${f3(avg(R)).padStart(14)}${`${pos}/${ids.length}`.padStart(13)}`)
}
