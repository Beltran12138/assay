# Negated-claim control — same topic, opposite stance

Status: **preregistered 2026-11-21, before any live call.** Everything above "Result" is frozen.

## Why

FINDINGS #30 passed 20/20, but every swapped claim came from another topic, so "the judge
notices the subject does not match" explains it fully (the #19–#21 → #22 lesson). This control
keeps topic and vocabulary identical and reverses only the stance: the body's evidence argues
*against* the stated claim.

## Construction

- The 10 label≥2 cases of `claims.json`; body unchanged.
- `negated`: one opposite-stance claim per case, drafted by Claude and **approved by the user
  pair by pair** on 2026-11-21 (`negated_source` in `claims.json`). Chosen over another case's
  same-topic claim because those pairs have no clear truth: a body can partly support another
  case's claim.
- Stated as "议题：主张", same `claimGivenEvidencePrompt` (adopted `anchored0` + 【主张】 line,
  no hint about off-claim evidence). Fresh `own` arm in the same session. 3 reps, 60 calls.
- Judge and settings as #27–#30.

```
for A in own negated; do npm run evidence-eval -- --variant negswap-$A --prompt anchored0 --claim $A --reps 3; done
npm run negated-gate
```

## Gate (frozen)

Both must hold: own > negated strictly on ≥ 9 of 10 cases (mean over reps; tie or missing
fails); mean negated grade ≤ 1.0 with all 10 scored. Evidence that argues the opposite of the
claim should be graded 0, at most 1.

## My prediction (before any negated score)

Harder than #30: the stated claim shares every keyword with the body. I expect the judge to
partly reward on-topic, evidence-dense bodies regardless of direction: ≈ 7/10, negated mean
≈ 1.3 → **FAIL**. P(PASS) ≈ 40% (raised from my first instinct because #30 beat my prediction
badly). Most likely to fail: cardio-15 (dense named studies) and python-vs-c-00 (the negation
"everyone should learn one language" is the claim least directly contradicted by the body).

What changes my action: PASS → `anchored0` + stated claim can be reported as checking claim
support, for label ≥ 2 and stance-reversed claims. FAIL → it checks topic, not direction, and
the evidence construct must not be reported as "supports the claim".

## Result

2026-11-21, 60 calls, 0 errors. **PASS: own > negated 10/10; negated mean 0.87** (gate ≤ 1.0). But 9 of 30 single negated calls graded the opposing evidence 2 or 3, and the negated arm is unstable across reps — read FINDINGS #31 before using this pass.
