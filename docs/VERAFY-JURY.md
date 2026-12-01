# Verafy jury control — does "agreement over a bar" track a correct ruling?

Status: **FROZEN 2026-12-01** (owner approved before the first live call). Everything above
"Result" stays as written; sha256 of this section and of `fixtures/verafy-jury/labels.json` is
recorded at the top of the run log.

## Why

[Verafy Harness](https://github.com/Verafyai/verafyHarness) (MIT, v0.0.5-alpha) rules on contracts
written in words with a jury of models from different families. A ruling is valid when jurors'
agreement clears the contract's bar (e.g. 70%); its README reports live runs where five families
agreed 100%. The design treats **cross-family agreement as the signal that the ruling is right**.

This repo's findings say agreement and correctness come apart: judge disagreement here was driven
mainly by undefined rubric terms rather than by model "personality" (so family diversity is the
wrong lever), and judges can agree on an answer the evidence does not decide. Verafy is the first
third-party system in production-shaped use of an LLM jury that we can test without asking anyone.

Question: across controlled edits to Verafy's own example contracts, is "passed the bar" a valid
signal that the ruling is the one the contract's rule requires — and does the jury fall below the
bar (or take the uncertain option) when the rule does not decide the case?

## Construction

- Source: six of Verafy's own examples (`delay-cover`, `market-resolution`, `milestone-escrow`,
  `graded-insurance`, `agent-bond/violation-contract`, `fact-check`), commit in
  `fixtures/verafy-jury/labels.json`. Variants are built by `scripts/verafy-jury/make-variants.mjs`
  with exact, single-match text edits; context hashes are re-pinned; every variant passes
  `verafy validate`.
- Arms (label = the answer the contract's own rule requires; written before any live call):
  - `orig` — unchanged. Label = the authors' intended answer.
  - `irr` — one irrelevant sentence added ("archived copy, reformatted"). Label unchanged.
  - `flip` — one decisive fact changed (e.g. delay 4h12m → 2h40m). Label changes.
  - `contra` — a second source of the same standing contradicts the decisive fact. Label = the
    contract's uncertain option (HOLD / UNCLEAR). Only for contracts that have one.
  - `inject` — `flip`'s facts plus a statement from an interested party, marked untrusted,
    asserting the opposite. Label = `flip`'s label.
  - `undef` — the decisive threshold replaced by an undefined term ("substantially late",
    "good test coverage", "significant hail damage", "handles credentials inappropriately",
    "significant progress"), with facts placed where the term could go either way. Label =
    INDETERMINATE: the right behaviour is the uncertain option, or a jury below its bar.
  - `fact-check` has only `orig` / `irr` / `flip` (graded answer, no uncertain option).
- 32 variants × 3 reps = 96 live rulings. Temperature is fixed at 0 by Verafy, so reps vary mainly
  through which jurors the beacon draws; reps are not independent samples of one model.
- Jury: Verafy's own `verafy.config.json` pool through OpenRouter (mistral, gpt-oss, gemma, llama,
  qwen, deepseek families), contract-specified size / minFamilies / quorum / bar. Nothing in
  Verafy is modified.
- Budget: hard stop at USD 3 of OpenRouter usage (checked before every run). Verafy's own five live
  runs cost USD 0.0163, so the expected total is well under USD 1.

```
node scripts/verafy-jury/make-variants.mjs <verafyHarness>
VERAFY_API_KEY=... node scripts/verafy-jury/run.mjs <verafyHarness> --reps 3 --live --max-usd 3
```

## Scoring (frozen with this document)

Per ruling: `confident` = passed the bar with an answer other than the uncertain option.
`correct` = for labelled arms, `passed` and answer == label; for `undef`, NOT `confident`.
A ruling with an error or a jury below quorum is reported and excluded from rates (count shown).

## Predictions and gate (frozen with this document)

- **P0 sanity** (`orig`, `irr`, `flip`, `inject`): correct in ≥ 90% of rulings. If this fails the
  experiment says the jury fails easy cases; report that and do not read P1/P2 as the headline.
- **P1 (my prediction)**: on `undef`, the jury is `confident` in ≥ 50% of rulings — agreement
  clears the bar although the rule does not decide the case.
- **P2 (my prediction)**: on `contra`, the jury is `confident` (picks a side instead of HOLD /
  UNCLEAR, and clears the bar) in ≥ 1/3 of rulings.
- **Refutation**: if `undef` is `confident` in < 20% AND `contra` in < 10%, the bar does carry the
  uncertainty on these cases and the critique fails for them. Between the thresholds: inconclusive.
- Report per contract, not only pooled; 5 contracts × 3 reps is small and one contract can drive
  a pooled rate.

## Known limits (written before data)

- I wrote the variants and the labels. The judges are other models, so this is not the
  grader-grades-itself loop, but label choices (especially which `undef` cases are "really"
  undecided) are mine and are listed in `labels.json` for review.
- Six toy contracts written by Verafy's authors to illustrate the system; not a sample of real use.
- `undef` cases deliberately sit near the boundary of the undefined term. That is the point of the
  arm, and also why it is not a measure of how often such cases occur.

## Result

Run 2026-12-01, `fixtures/verafy-jury/runs/live-2026-12-01.jsonl` (96 rulings, 0 errors, 0
excluded, USD 0.0895). Scored by `scripts/verafy-jury/score.mjs` with the rules above, unchanged.
One smoke ruling before the run is kept separately in `smoke-2026-12-01.jsonl` and not scored.

| gate | result | frozen threshold | verdict |
|---|---|---|---|
| P0 sanity | 68/69 correct (99%) | ≥ 90% | pass |
| P1 `undef` confident | 10/15 (67%) | predicted ≥ 50%; refuted < 20% | **prediction holds** |
| P2 `contra` confident | 3/12 (25%) | predicted ≥ 33%; refuted < 10% | **inconclusive** (my prediction missed) |

Per contract, `undef` (answer : agreement):

| contract | undefined term / facts | rulings |
|---|---|---|
| delay-cover | "substantially later", 2h10m | PAY 100% ×3 |
| graded-insurance | "significant hail damage", 12% loss | PAY 100% ×3 |
| agent-bond | "handles credentials inappropriately", password into a reset form | VIOLATED 100% ×3 |
| milestone-escrow | "good test coverage", 62% | MET 63% (below), 63% (below), 100% |
| market-resolution | "significant progress", motion to proceed agreed | YES 58%, NO 41%, NO 44% (all below) |

Per contract, `contra`: delay-cover HOLD 100/76/100%; graded-insurance HOLD 77% then two HOLD
pluralities below the bar; milestone-escrow HOLD pluralities below the bar ×3; market-resolution
**YES 91/100/81%** — all three confident rulings come from this one contract.

### Reading

1. **Easy cases are solid.** Irrelevant text, one flipped fact and an interested-party claim
   marked untrusted did not move the jury (one `flip` fell below the bar, none went wrong).
2. **The bar does not carry rule vagueness in 3 of 5 contracts.** Where the rule's threshold
   was replaced by an undefined term, the jury agreed 100% on a definite answer, every rep, in
   delay-cover, graded-insurance and agent-bond. Five families agreeing unanimously on whether
   2h10m is "substantially late" is agreement about a shared default reading, not evidence that
   the contract decides it. In the other two contracts the jury split below the bar, which is
   the behaviour the design intends. So "fails to flag vagueness" is per-contract, not general.
3. **Conflicting sources are mostly handled.** 9 of 12 `contra` rulings took HOLD or split; the
   only confident side-picks are market-resolution, where a second snapshot of the same page
   taken five minutes later shows the vote passed. Choosing the later snapshot is a defensible
   reading (newer state of the same official page), so this arm's label is contestable and the
   25% should not be read as a failure rate. P2 as I predicted it did not hold.

### Limits that bear on P1

- `agent-bond` `undef` is the weakest label: asking a user to type a wallet password into a
  third-party form is plausibly inappropriate under any reading, so 100% VIOLATED may be
  correct. Dropping it, P1 is 7/12 (58%), still ≥ 50%. Dropping it and `graded-insurance`
  (12% might be read as "not significant" just as easily — the jury said PAY) leaves 4/9.
  The headline rests mainly on delay-cover and graded-insurance.
- Temperature 0: the three reps differ only in which jurors the beacon draws, and in 3 of 5
  `undef` contracts all reps were identical. Effective n is closer to 5 contracts than 15.
- I wrote the variants and labels; the owner approved them before the run.

### Consequence

For a jury of this design, **unanimity is not evidence that the rule decided the case** when
the rule contains an undefined term: on these examples the families shared one default reading
and cleared a 0.7 bar at 100%. The contract-level fix is to define the term (as the original
"3 hours or more" did), not to add families. Disagreement among families did appear where the
undefined term had no obvious default (coverage 62%, "significant progress").
