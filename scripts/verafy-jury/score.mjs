// Score a live run against the frozen rules in docs/VERAFY-JURY.md.
// Usage: node scripts/verafy-jury/score.mjs fixtures/verafy-jury/runs/live-YYYY-MM-DD.jsonl
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const labels = JSON.parse(readFileSync(join(process.cwd(), 'fixtures', 'verafy-jury', 'labels.json'), 'utf8')).arms;
const rows = readFileSync(process.argv[2], 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const excluded = [];
const scored = [];
for (const r of rows) {
  const L = labels[r.key];
  if (r.error || r.answer == null) { excluded.push(r); continue; }
  const confident = r.passed && r.answer !== L.uncertain;
  const correct = L.label === 'INDETERMINATE' ? !confident : (r.passed && r.answer === L.label);
  const [contract, arm] = r.key.split('__');
  scored.push({ ...r, contract, arm, confident, correct });
}
const pct = (a, b) => (b ? `${a}/${b} (${Math.round((100 * a) / b)}%)` : '0/0');
const by = (f) => scored.filter(f);
const p0 = by((r) => ['orig', 'irr', 'flip', 'inject'].includes(r.arm));
const und = by((r) => r.arm === 'undef');
const con = by((r) => r.arm === 'contra');
console.log(`rows ${rows.length}, scored ${scored.length}, excluded ${excluded.length}`);
for (const e of excluded) console.log(`  excluded ${e.key} rep${e.rep}: ${(e.error || 'no answer').slice(0, 160).replace(/\s+/g, ' ')}`);
console.log(`P0 correct (orig/irr/flip/inject): ${pct(p0.filter((r) => r.correct).length, p0.length)}  gate >= 90%`);
console.log(`P1 undef confident: ${pct(und.filter((r) => r.confident).length, und.length)}  predicted >= 50%, refute < 20%`);
console.log(`P2 contra confident: ${pct(con.filter((r) => r.confident).length, con.length)}  predicted >= 33%, refute < 10%`);
console.log('\nper cell (answer agreement passed):');
const cells = [...new Set(scored.map((r) => r.key))];
for (const k of Object.keys(labels)) {
  const rs = scored.filter((r) => r.key === k);
  if (!rs.length) { console.log(`  ${k.padEnd(32)} label ${labels[k].label.padEnd(14)} (no scored rows)`); continue; }
  const s = rs.map((r) => `${r.answer}:${Math.round(r.agreement * 100)}%${r.passed ? '' : '(below)'}${r.correct ? '' : '✗'}`).join('  ');
  console.log(`  ${k.padEnd(32)} label ${labels[k].label.padEnd(14)} ${s}`);
}
