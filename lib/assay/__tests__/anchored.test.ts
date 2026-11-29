import { anchoredEvidencePrompt, scorePrompt } from '../argument-prompt'
import { parseAnchor, ScoreParseError } from '../parse'

describe('parseAnchor', () => {
  test('reads a bare integer and the last number', () => {
    expect(parseAnchor('2')).toBe(2)
    expect(parseAnchor(' 0\n')).toBe(0)
    expect(parseAnchor('<think>maybe 1 or 2</think>3')).toBe(3)
  })
  test('a 0..1 score is not silently read as an anchor', () => {
    expect(() => parseAnchor('0.67')).toThrow(ScoreParseError)
  })
  test('out of range or missing throws', () => {
    expect(() => parseAnchor('4')).toThrow(ScoreParseError)
    expect(() => parseAnchor('无法评估')).toThrow(ScoreParseError)
    expect(() => parseAnchor('<think>grade 2')).toThrow(ScoreParseError)
  })
})

describe('anchoredEvidencePrompt', () => {
  test('the two arms differ only in anchor 0', () => {
    const a = anchoredEvidencePrompt('X'), b = anchoredEvidencePrompt('X', true)
    expect(a).not.toBe(b)
    expect(b.replace('；无法读通、词序混乱、看不出主张的文本也给 0', '')).toBe(a)
  })
  test('carries the four rubric anchors and the argument', () => {
    const p = anchoredEvidencePrompt('论证正文')
    for (const s of ['0 = 纯断言', '1 = 有证据但与主张弱相关', '2 = 相关且可核', '3 = 多类证据']) expect(p).toContain(s)
    expect(p.endsWith('【论证】\n论证正文')).toBe(true)
  })
  test('does not carry the labeling policy execution rules', () => {
    expect(anchoredEvidencePrompt('X')).not.toMatch(/个人经历|糖原|先找主张/)
  })
  test('leaves the plain prompt untouched', () => {
    expect(scorePrompt('argument_evidence', 'X')).toContain('按 0 到 1 打分')
  })
})

describe('claimGivenEvidencePrompt', () => {
  const { claimGivenEvidencePrompt } = require('../argument-prompt')
  test('is the adopted anchored0 prompt with a stated claim on top', () => {
    const p: string = claimGivenEvidencePrompt('正文', '议题：主张')
    expect(p).toContain('【主张】议题：主张\n')
    expect(p).toContain('无法读通、词序混乱')
    expect(p.endsWith(anchoredEvidencePrompt('正文', true).split('\n').slice(1).join('\n'))).toBe(true)
  })
  test('does not tell the judge that off-claim evidence is worthless', () => {
    expect(claimGivenEvidencePrompt('正文', 'X')).not.toMatch(/别的主张|其他主张|不算/)
  })
})
