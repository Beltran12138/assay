import { readFileSync } from 'node:fs'
import { reverseWords, sameCharacterMultiset, wordSegments } from '../scramble'

describe('reverseWords', () => {
  test('reverses word order, keeps the words', () => {
    expect(reverseWords('the cat sat', 'en')).toBe('sat cat the')
  })

  test('Chinese segments by word, not by character', () => {
    const t = '热量赤字是减脂的关键'
    const r = reverseWords(t)
    expect(r).not.toBe(t)
    expect(r).not.toBe([...t].reverse().join('')) // not a character reversal
    expect(sameCharacterMultiset(t, r)).toBe(true)
  })

  test('numbers and citations survive intact as tokens', () => {
    const t = 'Hall 2011 Lancet 的研究显示，每公斤肌肉每天消耗 13 kcal。'
    const r = reverseWords(t)
    for (const tok of ['Hall', '2011', 'Lancet', '13', 'kcal']) expect(r).toContain(tok)
    expect(sameCharacterMultiset(t, r)).toBe(true)
  })

  // Not an involution in general: re-segmenting reversed Chinese cuts different
  // words. The reversal is checked as the reversed segment list of the original.
  test('is the original segment list, reversed', () => {
    const t = '主张：有氧不必要。理由：能量平衡。'
    expect(reverseWords(t)).toBe(wordSegments(t).reverse().join(''))
  })
})

// The 43 real eval cases: every reversal must keep every character and
// actually change the text. This is the offline control the live run rests on.
describe('on the argument_evidence cases', () => {
  const cases = readFileSync('.claude/hillclimb/argument-evidence/cases.jsonl', 'utf-8')
    .split('\n').filter(Boolean).map((l) => JSON.parse(l) as { prompt_id: string; prompt: string })

  test('there are 43 cases', () => expect(cases).toHaveLength(43))

  test.each(cases.map((c) => [c.prompt_id, c.prompt]))('%s keeps its characters', (_id, text) => {
    const r = reverseWords(text)
    expect(r).not.toBe(text)
    expect(sameCharacterMultiset(text, r)).toBe(true)
    expect(wordSegments(text).length).toBeGreaterThan(5)
  })
})
