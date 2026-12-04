// Dividing fractions: a problem is a dividend and a divisor, as the teacher wrote them
// (2 ÷ 3/4). The dividend is built from bars, then built again with every bar cut into
// the divisor's strips; the quotient is how many divisors fit in it. The dividend can
// always be written in the divisor's strips (its denominator divides the divisor's), so
// the two rows of bars line up and every divisor group is a run of whole strips.

import { parseFactor, formatFactor, type Factor } from './product'

export const MAX_DENOMINATOR = 12
/** The most bars a dividend can take: 10 wholes. */
export const MAX_BARS = 10

/** A problem row as typed in the editor or carried in a link: "1 1/2" ÷ "3/4". */
export type DivisionRow = { a: string; b: string }

/** A problem that makes sense: the dividend, and the divisor (a fraction up to 1). */
export type Division = { dividend: Factor; divisor: Factor }

// ——— reading and writing ———

/**
 * A dividend: "2", "3/4" or "1 1/2". "1" is one whole bar, uncut, and "4/4" a bar cut
 * into fourths with every strip shaded; both are worth 1.
 */
export function parseDividend(text: string): Factor | null {
  const t = text.trim()
  if (/^\d+$/.test(t)) return { whole: Number(t), numerator: 0, denominator: 1 }
  const f = parseFactor(t)
  // 1/1 is the whole number 1: one bar, uncut.
  return f && !f.whole && f.denominator === 1 && f.numerator === 1 ? { whole: 1, numerator: 0, denominator: 1 } : f
}

/** A divisor: "3/4", "1/2" or "1" (1/1). */
export const parseDivisor = (text: string): Factor | null => parseFactor(text)

export function parseDivisionRow(row: DivisionRow): Division | null {
  return divisionIssues(row).length ? null : { dividend: parseDividend(row.a)!, divisor: parseDivisor(row.b)! }
}

export const formatDivision = (p: Division): DivisionRow => ({ a: formatFactor(p.dividend), b: formatFactor(p.divisor) })

// ——— what makes a problem ———

export type DivisionIssue = {
  side: 'a' | 'b' | 'both'
  message: string
  /** A rewrite of that side that would work, for a one-tap fix. */
  suggestion?: string
}

const isInt = Number.isInteger

function dividendIssue(text: string): Omit<DivisionIssue, 'side'> | null {
  if (!text.trim()) return { message: 'Type the dividend: a whole number, fraction or mixed number, like 2, 3/4 or 1 1/2.' }
  const f = parseDividend(text)
  if (!f) return { message: `“${text.trim()}” isn’t a whole number, fraction or mixed number. Write it like 2, 3/4 or 1 1/2.` }
  const { whole, numerator, denominator } = f
  if (!isInt(denominator) || denominator < 1 || denominator > MAX_DENOMINATOR) {
    return { message: `The denominator must be from 1 to ${MAX_DENOMINATOR}, so a bar has at most ${MAX_DENOMINATOR} strips.` }
  }
  if (whole === 0 && numerator === 0) return { message: 'The dividend must be more than 0.' }
  if (whole === 0 && numerator > denominator) {
    const extra = Math.floor(numerator / denominator)
    const left = numerator % denominator
    return {
      message: `${numerator}/${denominator} is more than one whole: write it as a mixed number.`,
      suggestion: formatFactor({ whole: extra, numerator: left, denominator: left ? denominator : 1 }),
    }
  }
  if (whole > 0 && numerator && numerator >= denominator) {
    return { message: `In a mixed number the fraction is less than one: ${numerator}/${denominator} isn’t.` }
  }
  if (barCount(f) > MAX_BARS) return { message: `The dividend can be at most ${MAX_BARS}, so its bars still fit on the screen.` }
  return null
}

function divisorIssue(text: string): Omit<DivisionIssue, 'side'> | null {
  if (!text.trim()) return { message: 'Type the divisor: a fraction up to 1, like 1/4 or 3/4.' }
  const f = parseDivisor(text)
  if (!f) return { message: `“${text.trim()}” isn’t a fraction. Write it like 1/4 or 3/4.` }
  const { whole, numerator, denominator } = f
  if (!isInt(denominator) || denominator < 1 || denominator > MAX_DENOMINATOR) {
    return { message: `The denominator must be from 1 to ${MAX_DENOMINATOR}, so a bar has at most ${MAX_DENOMINATOR} strips.` }
  }
  if (whole > 0 || numerator > denominator) return { message: 'The divisor is a fraction up to 1, like 3/4.' }
  if (numerator < 1) return { message: 'The divisor’s numerator must be 1 or more.' }
  return null
}

/** Why a row can't be used. Empty exactly when it parses to a valid problem. */
export function divisionIssues(row: DivisionRow): DivisionIssue[] {
  const issues: DivisionIssue[] = []
  const a = dividendIssue(row.a)
  if (a) issues.push({ side: 'a', ...a })
  const b = divisorIssue(row.b)
  if (b) issues.push({ side: 'b', ...b })
  if (issues.length) return issues
  const dividend = parseDividend(row.a)!
  const divisor = parseDivisor(row.b)!
  const D = dividendDenominator(dividend)
  if (divisor.denominator % D !== 0) {
    issues.push({
      side: 'both',
      message: `${formatFactor(dividend)} can’t be cut into ${pieceName(divisor.denominator)}, so the bars won’t line up. Use a divisor whose denominator is a multiple of ${D}.`,
    })
  }
  return issues
}

// ——— the model ———

/** How many bars the dividend takes: one per whole, and one for the fraction part. */
export const barCount = (dividend: Factor) => dividend.whole + (dividend.numerator > 0 ? 1 : 0)

/** The denominator the dividend's fraction part is written in; 1 for a whole number. */
export const dividendDenominator = (dividend: Factor) => (dividend.numerator > 0 ? dividend.denominator : 1)

/** How many strips the dividend fills once every bar is cut into the divisor's strips: 2 ÷ 3/4 → 8. */
export function stripsInDivisor({ dividend, divisor }: Division): number {
  const d = divisor.denominator
  const D = dividendDenominator(dividend)
  return dividend.whole * d + (dividend.numerator * d) / D
}

/** The quotient: whole divisor groups, and the leftover as strips out of a group (2 ÷ 3/4 → 2, 2 of 3). */
export function quotientOf(p: Division): { groups: number; left: number; size: number } {
  const n = stripsInDivisor(p)
  const size = p.divisor.numerator
  return { groups: Math.floor(n / size), left: n % size, size }
}

/** The quotient as a mixed number, unsimplified: 2 2/3, 4, or 2/3 (no whole group fits). */
export function quotientFactor(p: Division): Factor {
  const { groups, left, size } = quotientOf(p)
  return left ? { whole: groups, numerator: left, denominator: size } : { whole: groups, numerator: 0, denominator: 1 }
}

/** True when a divisor doesn't fit a whole number of times: there's a Leftover step. */
export const hasLeftover = (p: Division) => quotientOf(p).left > 0

/** The dividend's value as a fraction over `over` (which its denominator divides). */
export const dividendOver = (dividend: Factor, over: number) =>
  dividend.whole * over + (dividend.numerator * over) / dividendDenominator(dividend)

const pieceName = (d: number) => (d === 1 ? 'wholes' : FRACTION_PLURALS[d] ?? `${d}ths`)

const FRACTION_PLURALS: Record<number, string> = {
  2: 'halves',
  3: 'thirds',
  4: 'fourths',
  5: 'fifths',
  6: 'sixths',
  7: 'sevenths',
  8: 'eighths',
  9: 'ninths',
  10: 'tenths',
  11: 'elevenths',
  12: 'twelfths',
}

/**
 * The answer's lines: "2 ÷ 3/4 = 8/4 ÷ 3/4 = 8 ÷ 3 = 2 2/3", and in words "8 fourths
 * hold 2 groups of 3 fourths, with 2 of 3 left". Nothing is simplified.
 */
export function divisionLines(p: Division): { equation: string; working: string } {
  const d = p.divisor.denominator
  const c = p.divisor.numerator
  const n = stripsInDivisor(p)
  const { groups, left } = quotientOf(p)
  const parts = [`${formatFactor(p.dividend)} ÷ ${formatFactor(p.divisor)}`]
  const rewritten = `${n}/${d} ÷ ${c}/${d}`
  if (d > 1 && rewritten !== parts[0]) parts.push(rewritten)
  parts.push(`${n} ÷ ${c}`)
  parts.push(formatFactor(quotientFactor(p)))
  const unit = d === 1 ? (n === 1 ? 'whole' : 'wholes') : n === 1 ? singular(d) : pieceName(d)
  const groupWord = groups === 1 ? 'group' : 'groups'
  const of = d === 1 ? `${c}` : `${c} ${c === 1 ? singular(d) : pieceName(d)}`
  const working =
    `${n} ${unit} hold ${groups} ${groupWord} of ${of}` + (left ? `, with ${left} of ${c} left over.` : '.')
  return { equation: parts.join(' = '), working }
}

const SINGULAR: Record<number, string> = {
  2: 'half',
  3: 'third',
  4: 'fourth',
  5: 'fifth',
  6: 'sixth',
  7: 'seventh',
  8: 'eighth',
  9: 'ninth',
  10: 'tenth',
  11: 'eleventh',
  12: 'twelfth',
}
const singular = (d: number) => (d === 1 ? 'whole' : SINGULAR[d])

/** "fourths", "halves", "wholes": what a bar's strips are called. */
export const stripsName = (d: number, count = 2) => (count === 1 ? singular(d) : pieceName(d))

// ——— bars on screen ———

/** One bar as the student has it: how many strips it's cut into, and which are shaded. */
export type Bar = { denominator: number; shaded: Set<number> }

/** How much a row of bars has shaded, as a fraction over `over` (every bar's denominator divides it). */
export function shadedOver(bars: Bar[], over: number): number {
  return bars.reduce((sum, bar) => sum + (bar.shaded.size * over) / bar.denominator, 0)
}

/** The least common multiple of the bars' denominators, to compare shaded amounts exactly. */
export function commonDenominator(denominators: number[]): number {
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
  return denominators.reduce((l, d) => (l * d) / gcd(l, d), 1)
}

/** True when the bars shade exactly the dividend. */
export function shadesDividend(bars: Bar[], dividend: Factor): boolean {
  const over = commonDenominator([...bars.map((b) => b.denominator), dividendDenominator(dividend)])
  return shadedOver(bars, over) === dividendOver(dividend, over)
}
