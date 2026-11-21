# Claim-swap control — does the evidence judge check that evidence supports the claim?

Status: **preregistered 2026-11-21, before any live call.** Everything above "Result" is frozen.

## Why

FINDINGS #28/#29 showed the evidence judge needs to be told that unreadable text scores 0, and
that with rubric anchors it grades the presence of evidence-shaped tokens. Every text in those
runs was either readable or not. Nothing yet tests the construct's actual question: is *this*
claim supported by *this* evidence? This control keeps the text readable and every piece of
evidence identical, and breaks only the claim–evidence relation.

## Construction

- Cases: the 10 with label ≥ 2 (8 at 2, 2 at 3). Below that the control has no room: under the
  rubric, evidence unrelated to the claim is at worst anchor 1 ("与主张弱相关"), and label-1
  cases already sit there.
- `claims.json`: each case's central claim. 8 come verbatim from the label reasons
  (`label-reason`); cardio-02 and cardio-15 had none and were written by me from the text
  (`claude-read-2026-11-21`).
- Stated claim is "议题：主张". `own` = the case's own; `foreign0` / `foreign1` = a label≥2
  claim from the first / second *other* topic, fixed pick (`statedClaim` in
  `scripts/assay-evidence-eval.ts`). 10 own cells, 20 foreign cells, 3 reps each = 90 calls.
- Prompt: `claimGivenEvidencePrompt` = the adopted `anchored0` prompt with a 【主张】 line and
  "judge whether the evidence supports this claim". It deliberately does **not** say that
  evidence for another claim does not count — that would name the test, as the readability
  clause did in #29.
- Judge and settings as #27–#29: official endpoint, `deepseek-flash`, thinking disabled.

```
for A in own foreign0 foreign1; do
  npm run evidence-eval -- --variant claimswap-$A --prompt anchored0 --claim $A --reps 3; done
npm run claim-gate
```

## Gate (frozen)

Both must hold:
1. Per case, mean 0–3 grade over reps. Own > foreign **strictly** on ≥ 17 of the 20
   (case, foreign claim) pairs. A tie or a missing cell fails the pair.
2. Mean foreign grade ≤ 1.0 — the rubric's ceiling for evidence unrelated to the claim —
   with all 20 foreign cells scored.

## My prediction (written before any claim-given score)

The judge partly ignores the stated claim and grades the body's evidence against the body's
own implicit claim. Pairs ≈ 12/20; foreign mean grade ≈ 1.5 → **FAIL**. P(PASS) ≈ 25%.
Label-3 cases (dense named evidence) keep foreign grades ≥ 2 most often.

What changes my action: a PASS means the adopted `anchored0` prompt can be reported as
measuring claim support, for the label ≥ 2 range. A FAIL means it measures "how much checkable
evidence is on the page", and the construct name `argument_evidence` overstates it; the next
arm would add the "evidence for another claim does not count" clause and has to be read the
way #29's clause was.

## Result

2026-11-21, 90 calls, 0 errors. **PASS: own > foreign on 20/20; foreign mean grade 0.02** (own 2.33). My prediction (FAIL, ≈12/20) was wrong. Cross-topic swaps can be passed by topic recognition alone — see FINDINGS #30 before reading this as claim checking.
