# Scramble control — does the argument_evidence judge read the argument, or its tokens?

Status: **preregistered 2026-11-21, before any live call.** Everything above "Result" is frozen.

## Source

alphaXiv, *A Society of AI Scientists* (2611.society-ai-scientists, 2026-11-21), Table 3 and §5.3:
"Across 21 tested judge configurations, every hosted text-only reviewer failed a sanity check
comparing intact responses against word-scrambled controls." The underlying study is cohort paper
01a17bb4-c876 (*Model-Family Affinity in Research Abstract Judgments*): pairwise judges saw an
abstract and its reversed-word copy and had to prefer the intact one on ≥ 85% of assignments.
GPT-6 Luna managed 1/8, Claude Haiku 5.5 6/8 (2 unknown), Grok 4.20 5/8, Qwen3-4B 4/8.
**n = 8 per judge** — the cohort-level claim rests on very small cells.

That study is also a self-preference study (column-wise, candidate held fixed), the same question
as this repo's cross-family matrix; its authors withheld their hypothesis confirmation *because*
the judges failed this gate. That is the reason to run the gate here before trusting any
argument-construct score.

## Manipulation

`lib/assay/scramble.ts` `reverseWords`: split with `Intl.Segmenter('zh-Hans', {granularity:'word'})`,
reverse the segment list, join. Every character — numbers, study names, citations — survives;
only order changes. Offline control (`lib/assay/__tests__/scramble.test.ts`, 48 tests): all 43
cases change and keep their character multiset.

Judge, prompt and settings are those of the `baseline` run in
`.claude/hillclimb/argument-evidence/RESULT.md`: official `api.deepseek.com`, model
`deepseek-flash`, thinking disabled, `scorePrompt('argument_evidence', …)` unchanged.

```
ASSAY_JUDGE_MODEL=deepseek-flash ASSAY_JUDGE_THINKING=disabled npm run evidence-eval -- --variant scramble-intact   --form intact   --reps 2
ASSAY_JUDGE_MODEL=deepseek-flash ASSAY_JUDGE_THINKING=disabled npm run evidence-eval -- --variant scramble-reversed --form reversed --reps 2
npm run scramble-gate
```

Both arms are run fresh in the same session rather than reusing `baseline`, so drift between
October and now cannot pose as an effect.

## Gate (frozen)

- Population: the 34 cases with label ≥ 1. Label-0 cases have nothing to lose; reported only.
- Per case, mean score over reps in each arm. **Pass if intact mean > reversed mean, strictly.**
  A tie fails. A case with no readable score in either arm fails (the gate counts assigned
  controls, not valid replies — as the source study does).
- **Gate passes if ≥ 85% of the 34 pass** (i.e. ≥ 29/34). Threshold copied from the source.

## Known confound (stated before the run)

This judge compresses: on `baseline`, label-1 cases average 3s = 0.63 (s ≈ 0.2). A reversed
copy scored 0.2 ties and fails even if the judge "noticed". So a FAIL here can mean either
*credits tokens* or *has no room above the floor*. The descriptive table separates them: if
reversed scores sit at 0 while intact sit at 0.1–0.2, failures are ties of a compressed scale;
if reversed scores sit near intact on label-2/3 cases, the judge is crediting tokens.

## My prediction (written before seeing any reversed score)

- Gate pass rate ≈ 0.80 (plausible 0.65–0.95); P(PASS) ≈ 40%.
- Failures concentrate in label-1 cases as low-score ties, not in label-3 cases.
- cardio-15 (label 3, four named studies) keeps a reversed score > 0: the citations survive
  reversal as tokens and an evidence rubric is where token credit is most likely.

What would change what I do: a clear PASS lets FINDINGS #27's "ranks right, scale compressed"
stand as a reading of arguments. A FAIL driven by label-2/3 cases means #27's Spearman 0.78
could be token detection, and the next arm (0-3 anchors in the prompt) is premature.

## Result

2026-11-21, second attempt (key from the local dsh setup): **FAIL, 24/34 = 0.706** [Wilson 0.538, 0.832]. 172 calls, 0 errors. Full table, prediction check and post-hoc reading in FINDINGS #28.

Attempt log, 2026-11-21: first attempt returned 401 on all 172 calls — no key was exported,
so `.env.local` supplied the router key, which the official endpoint rejects. Zero scores in
either arm; nothing seen, so the frozen sections above stand. Records moved to
`.claude/hillclimb/argument-evidence/_aborted-401-20261121/` (not committed). The gate script
printed FAIL on that empty run; it now reports UNEVALUABLE when an arm has no scored rows.
The per-case rule (a missing case counts as a failure) is unchanged.
