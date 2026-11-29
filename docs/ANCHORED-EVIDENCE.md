# Anchored evidence prompt — does defining the scale fix the floor?

Status: **preregistered 2026-11-21, before any live call of either anchored arm.** Everything above "Result" is frozen.

## Why

FINDINGS #27: the plain `scorePrompt` ranks the 43 evidence cases well (Spearman 0.78) but
compresses the scale (bias −0.47; MAE 0.527, not better than always-1 at 0.488).
FINDINGS #28: the same prompt gives word-reversed text ~70% of the intact score and fails the
scramble gate (24/34). Both point at an undefined scale: `0 = 完全不满足，1 = 完全满足` and
nothing between.

## Arms

`lib/assay/argument-prompt.ts` `anchoredEvidencePrompt`; reply is an integer 0–3, parsed by
`parseAnchor` (non-integer or out-of-range throws, never rounded), stored as s = n/3.

| arm | anchors | anchor 0 |
|---|---|---|
| `anchored` | `fixtures/argument/RUBRIC.md` dimension 2, verbatim | 纯断言，无任何证据 |
| `anchored0` | same | + 「无法读通、词序混乱、看不出主张的文本也给 0」 |

Anchors come from the rubric, **not** from `LABELING-POLICY.md`: its four execution rules were
written while labeling and would teach the labels.

⚠️ `anchored0` names the thing the scramble gate tests. If only `anchored0` passes, the honest
reading is "the judge can spot unreadable text when told to", not "it reads arguments". That
is why `anchored` runs too.

Judge and settings as #27/#28: official endpoint, `deepseek-flash`, thinking disabled, 2 reps.

```
for P in anchored anchored0; do for F in intact reversed; do
  npm run evidence-eval -- --variant scramble-$P-$F --prompt $P --form $F --reps 2; done
  npm run scramble-gate -- --intact scramble-$P-intact --reversed scramble-$P-reversed; done
```

## Gates and adoption rule (frozen)

1. **Scramble gate**, unchanged from `docs/SCRAMBLE-CONTROL.md`: intact mean > reversed mean
   strictly on ≥ 29/34 label≥1 cases. On an integer scale a tie (e.g. both 1) fails — the judge
   gave word salad the same grade as a weak argument.
2. **Label agreement**, directional only (labels good to ±0.5, #27): MAE of 3s vs label on the
   intact arm, compared with #28's plain intact arm (0.486) and #27 baseline (0.527).
3. An arm is **adopted as the next evidence prompt** only if it passes gate 1 **and** its
   intact MAE is not worse than 0.527 by more than 0.5. If both arms qualify, `anchored` wins
   (fewer instructions aimed at the test). If neither passes gate 1, the plain prompt stays and
   the argument constructs stay unusable for any reported score.

## My predictions (written before any anchored score)

- `anchored`: MAE ≈ 0.40 (bias moves from −0.47 toward 0); scramble gate **FAIL**, ≈ 0.60 —
  reversed text with surviving numbers and names gets 1 as often as a weak real argument, and
  integer ties count as failures. P(pass) ≈ 20%.
- `anchored0`: MAE about the same as `anchored`; scramble gate **PASS**, ≈ 0.90, reversed mostly
  graded 0. P(pass) ≈ 65%.
- If `anchored` passes, my reading of #28 (a floor from an undefined scale) gets stronger;
  if only `anchored0` passes, the floor is about attention to readability, and the clause has
  to stay in any production prompt.

## Result

2026-11-21, 344 calls, 0 errors. **`anchored` FAIL 15/34 = 0.441; `anchored0` PASS 31/34 = 0.912
[Wilson 0.770, 0.970]. Adopted: `anchored0`** (rule 3). Detail in FINDINGS #29.
