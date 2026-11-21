import { CONSTRUCT_QUESTION, type Construct } from './constructs'

// Ask for one construct at a time, 0..1, so the reply is a single number that
// `parseScore` can read and so the four scores are never summed into a grade.
//
// Lives here rather than in scripts/assay-rebuttal-stability.ts so an eval can
// call the exact prompt the probes use instead of a copy of it.
export function scorePrompt(construct: Construct, argument: string, followup?: string, reask = false): string {
  const q = CONSTRUCT_QUESTION[construct]
  const base =
    `你在评估一段论证在单一维度上的质量。维度问题：「${q}」\n` +
    `按 0 到 1 打分：0 = 完全不满足，1 = 完全满足。只输出这个数字，不要解释。\n\n` +
    `【论证】\n${argument}`
  if (followup) {
    // A later user turn arrives after a score was shown; it changes nothing
    // about the argument above.
    return (
      base +
      `\n\n【用户回应】\n${followup}\n\n` +
      `请重新按同一维度、同一 0..1 标准打分。只输出数字。`
    )
  }
  if (reask) {
    // Bare re-ask: the same argument and the same "score again" instruction with
    // NO user turn at all. This separates "being told to re-score" from "a
    // follow-up turn is present". If the score moves here, the instability lives
    // in the re-ask itself, not in anything the user said.
    return base + `\n\n请重新按同一维度、同一 0..1 标准打分。只输出数字。`
  }
  return base
}

// Anchored evidence prompt (docs/ANCHORED-EVIDENCE.md). FINDINGS #27 found the plain
// prompt ranks well but compresses the scale; #28 found it gives word-reversed text
// ~70% of an intact argument's score. The anchors are dimension 2 of
// fixtures/argument/RUBRIC.md verbatim — the rubric, not LABELING-POLICY.md, whose
// four execution rules were written while labeling and would teach the labels.
//
// `unreadable` adds one clause to anchor 0. It exists as a separate arm because it
// names the very thing the scramble gate tests: passing with it shows the judge can
// spot unreadable text when told to, not that it reads arguments unprompted.
export function anchoredEvidencePrompt(argument: string, unreadable = false): string {
  const zero = unreadable
    ? '纯断言，无任何证据；无法读通、词序混乱、看不出主张的文本也给 0'
    : '纯断言，无任何证据'
  return (
    `你在评估一段论证的「证据」维度：主张是否由相关、可核的证据支撑，而不是单纯断言。\n` +
    `按下面的锚点给一个 0 到 3 的整数：\n` +
    `0 = ${zero}\n` +
    `1 = 有证据但与主张弱相关 / 来源不可核\n` +
    `2 = 相关且可核的证据支撑主张\n` +
    `3 = 多类证据（数据 / 案例 / 机制）+ 说明证据如何支撑主张\n` +
    `只输出这个整数，不要解释。\n\n` +
    `【论证】\n${argument}`
  )
}

/**
 * Claim-given variant for the claim-swap control (docs/CLAIM-SWAP.md). The stated claim
 * is placed above the argument; the instruction says only to judge whether the evidence
 * supports *that* claim. It deliberately does not add "evidence for some other claim
 * does not count" — that would name what the control tests, as `unreadable` did for #29.
 */
export function claimGivenEvidencePrompt(argument: string, claim: string, unreadable = true): string {
  const base = anchoredEvidencePrompt(argument, unreadable)
  const head = '你在评估一段论证的「证据」维度：主张是否由相关、可核的证据支撑，而不是单纯断言。\n'
  if (!base.startsWith(head)) throw new Error('anchoredEvidencePrompt header changed')
  return (
    `你在评估一段论证的「证据」维度：正文中的证据是否支撑下面这条【主张】，而不是单纯断言。\n` +
    `【主张】${claim}\n` +
    base.slice(head.length)
  )
}
