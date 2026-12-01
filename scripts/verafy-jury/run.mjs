// Run the frozen Verafy jury variants (docs/VERAFY-JURY.md) and append one JSON line per ruling.
// Usage: node scripts/verafy-jury/run.mjs <verafyHarness dir> --reps 3 [--live] [--max-usd 3] [--only name__arm,...]
// Live mode needs VERAFY_API_KEY (an OpenRouter key) in the environment; it is never printed or written.
import { readFileSync, appendFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const args = process.argv.slice(2);
const vh = args[0];
const flag = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const live = args.includes('--live');
const reps = Number(flag('--reps', '3'));
const maxUsd = Number(flag('--max-usd', '3'));
const only = flag('--only', null)?.split(',');
const dir = join(process.cwd(), 'fixtures', 'verafy-jury');
const labels = JSON.parse(readFileSync(join(dir, 'labels.json'), 'utf8'));
const runsDir = join(dir, 'runs');
mkdirSync(runsDir, { recursive: true });
const outFile = join(runsDir, `${live ? 'live' : 'mock'}-${new Date().toISOString().slice(0, 10)}.jsonl`);

async function usage() {
  const r = await fetch('https://openrouter.ai/api/v1/key', { headers: { Authorization: `Bearer ${process.env.VERAFY_API_KEY}` } });
  if (!r.ok) throw new Error(`key check HTTP ${r.status}`);
  return (await r.json()).data.usage;
}

if (live && !process.env.VERAFY_API_KEY) { console.error('VERAFY_API_KEY not set'); process.exit(2); }
const u0 = live ? await usage() : 0;
const cells = Object.keys(labels.arms).filter((k) => !only || only.includes(k));
console.log(`${cells.length} variants x ${reps} reps, ${live ? 'LIVE' : 'mock'}, writing ${outFile}`);
for (let rep = 1; rep <= reps; rep++) {
  for (const key of cells) {
    if (live) {
      const spent = (await usage()) - u0;
      if (spent > maxUsd) { console.error(`stop: spent ${spent.toFixed(4)} USD > cap ${maxUsd}`); process.exit(3); }
    }
    const f = join(dir, labels.arms[key].file);
    const cli = ['bin/verafy.js', 'run', f, '--json', ...(live ? ['--live'] : [])];
    let row = { key, rep, at: new Date().toISOString(), live };
    try {
      const out = execFileSync(process.execPath, cli, { cwd: vh, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 300000 });
      const block = JSON.parse(out);
      const r = block.rulings[0];
      row = { ...row, block: block.hash, answer: r.answer, agreement: r.agreement, bar: r.bar, passed: r.passed, exit: r.exit,
        votes: r.votes.map((v) => ({ harness: v.harness, family: v.family, model: v.model, answer: v.answer, confidence: v.confidence })),
        dropped: r.dropped ?? null };
    } catch (e) {
      row.error = String(e.stderr || e.message).slice(0, 2000);
    }
    appendFileSync(outFile, JSON.stringify(row) + '\n');
    console.log(`${key} rep${rep}: ${row.error ? 'ERROR' : `${row.answer} ${Math.round(row.agreement * 100)}% bar ${row.bar} ${row.passed ? 'passed' : 'below'}`}`);
  }
}
if (live) console.log(`spent ${((await usage()) - u0).toFixed(4)} USD`);
