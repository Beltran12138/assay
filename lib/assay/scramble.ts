/**
 * Word-reversal control: the same words, in an order that carries no claims.
 *
 * Borrowed from the intact-versus-scrambled gate in study 01a17bb4-c876 of the
 * alphaXiv agent cohort ("Model-Family Affinity in Research Abstract Judgments",
 * 2026-10-26), where every primary judge failed to prefer an intact abstract over
 * its reversed-word copy at the frozen 85% minimum (n=8 per judge).
 *
 * Chinese has no spaces, so "word" means an Intl.Segmenter word segment.
 * Punctuation and whitespace are segments too and travel with the reversal, so
 * every character — every number, study name and citation — is kept
 * exactly. Only the order changes. That is the point: a judge that still credits
 * the reversed text is crediting tokens, not an argument.
 *
 * Reversing destroys readability and claim relations together. Passing this is a
 * minimum check on the response path, not evidence of judgment (the source study
 * says the same of its own gate).
 */

export function wordSegments(text: string, locale = 'zh-Hans'): string[] {
  const seg = new Intl.Segmenter(locale, { granularity: 'word' })
  return Array.from(seg.segment(text), (s) => s.segment)
}

export function reverseWords(text: string, locale = 'zh-Hans'): string {
  return wordSegments(text, locale).reverse().join('')
}

/**
 * Offline check that a reversal kept every character. Not a segment check:
 * dictionary segmentation depends on context, so re-segmenting the reversed text
 * cuts different words and a segment comparison fails on a correct reversal.
 */
export function sameCharacterMultiset(a: string, b: string): boolean {
  const key = (t: string) => [...t].sort().join('')
  return key(a) === key(b)
}
