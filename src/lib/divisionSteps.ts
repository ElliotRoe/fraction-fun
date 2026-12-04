// Dividing fractions' steps, what each step's button checks, its hints, and Watch mode's
// way of playing each one with the same actions a student's taps would trigger.

import { ramp } from './autoplay'
import { formatFactor } from './product'
import {
  barCount,
  dividendDenominator,
  hasLeftover,
  quotientOf,
  shadesDividend,
  stripsInDivisor,
  stripsName,
  type Bar,
  type Division,
} from './division'

export type DivisionStep =
  | 'question'
  | 'dividendBars'
  | 'dividendShade'
  | 'divisorBars'
  | 'divisorShade'
  | 'group'
  | 'leftoverCut'
  | 'leftoverShade'
  | 'answer'

export const DIVISION_STEPS: DivisionStep[] = [
  'question',
  'dividendBars',
  'dividendShade',
  'divisorBars',
  'divisorShade',
  'group',
  'leftoverCut',
  'leftoverShade',
  'answer',
]

/** The steps this problem has: Leftover cut and Leftover shade only when there is a leftover. */
export const divisionStepsFor = (p: Division): DivisionStep[] =>
  DIVISION_STEPS.filter((s) => (s !== 'leftoverCut' && s !== 'leftoverShade') || hasLeftover(p))

/** "3/4", "1/2", "1" (1/1 is just 1 to a student). */
export const writtenDivisor = (p: Division) =>
  p.divisor.denominator === 1 ? '1' : `${p.divisor.numerator}/${p.divisor.denominator}`

/** The Group step's question: "How many 3/4s fit in 2?" */
export const groupQuestion = (p: Division) => `How many ${writtenDivisor(p)}s fit in ${formatFactor(p.dividend)}?`

// ——— checks ———

/** Why the dividend's bars aren't right yet, or null when they are. */
export function dividendBarsWrong(p: Division, bars: Bar[]): 'count' | 'fraction' | null {
  if (bars.length !== barCount(p.dividend)) return 'count'
  const D = dividendDenominator(p.dividend)
  if (D > 1 && bars[bars.length - 1].denominator % D) return 'fraction'
  return null
}

export const dividendShadeRight = (p: Division, bars: Bar[]) => shadesDividend(bars, p.dividend)

/** Every divisor bar is cut into the divisor's strips. */
export const divisorBarsRight = (p: Division, bars: Bar[]) => bars.every((b) => b.denominator === p.divisor.denominator)

/** The divisor row shades the dividend: as many strips as it fills. */
export const divisorShadeRight = (p: Division, bars: Bar[]) =>
  bars.reduce((s, b) => s + b.shaded.size, 0) === stripsInDivisor(p)

/** Leftover cut: the group bar is cut into one strip for each strip a group holds (thirds, for ÷ 3/4). */
export const leftoverCutRight = (p: Division, groupBar: Bar) => groupBar.denominator === quotientOf(p).size

/** Leftover shade: the group bar shades as many strips as are left over. */
export const leftoverShadeRight = (p: Division, groupBar: Bar) =>
  groupBar.denominator === quotientOf(p).size && groupBar.shaded.size === quotientOf(p).left

/**
 * The bars packed: every whole shaded from the left, so the shading lines up across
 * the rows and divisor groups run on from bar to bar. `strips` is how many strips are
 * shaded, counted in each bar's own strips (the last bar's run may stop part-way).
 */
export function packed(bars: Bar[], amount: { whole: number; part: number }): Bar[] {
  return bars.map((bar, i) => {
    const count = i < amount.whole ? bar.denominator : i === amount.whole ? amount.part : 0
    return { denominator: bar.denominator, shaded: new Set(Array.from({ length: count }, (_, k) => k)) }
  })
}

/** The dividend's shading in each bar's strips, for `packed`: 1 1/2 in halves → 1 whole, 1 strip. */
export function dividendInStrips(p: Division, lastDenominator: number) {
  const D = dividendDenominator(p.dividend)
  return { whole: p.dividend.whole, part: (p.dividend.numerator * lastDenominator) / D }
}

// ——— hints ———

export type DivisionHint = { text: string; pulse: boolean }

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/**
 * Hints get more direct with each wrong try (attempt 1, 2, 3+), but never set the value.
 * `bars` is the row on screen, for a hint that says what's off about it.
 */
export function divisionHint(p: Division, step: DivisionStep, attempt: number, bars: Bar[] = []): DivisionHint | null {
  if (attempt < 1) return null
  const level = Math.min(attempt, 3)
  const { dividend, divisor } = p
  const written = formatFactor(dividend)
  const D = dividendDenominator(dividend)
  const count = barCount(dividend)
  const fracPart = `${dividend.numerator}/${dividend.denominator}`
  const d = divisor.denominator
  const n = stripsInDivisor(p)
  const { groups, left, size } = quotientOf(p)
  const say = (pair: [string, string]): DivisionHint => ({ text: level === 1 ? pair[0] : pair[1], pulse: level >= 3 })
  switch (step) {
    case 'dividendBars': {
      if (dividendBarsWrong(p, bars) === 'fraction') {
        return say([
          `The last bar is the ${fracPart}. What is it cut into?`,
          `${fracPart} → cut the last bar into ${stripsName(D)}.`,
        ])
      }
      return say([
        `How many bars does ${written} need? Each whole is a bar.`,
        dividend.numerator
          ? `${written} is ${plural(dividend.whole, 'whole bar')}${dividend.whole ? ' and one more' : ''} for ${fracPart} → ${plural(count, 'bar')}.`
          : `${written} is ${plural(dividend.whole, 'whole')} → ${plural(count, 'bar')}.`,
      ])
    }
    case 'dividendShade':
      return say([
        `Shade ${written}. Tap a whole bar to shade all of it.`,
        dividend.numerator
          ? `Shade ${plural(dividend.whole, 'whole bar')}${dividend.whole ? ', then' : ''} ${dividend.numerator} of the ${stripsName(D)}.`
          : `Shade all ${plural(dividend.whole, 'bar')}.`,
      ])
    case 'divisorBars':
      return say([
        `Look at the bottom number of ${writtenDivisor(p)}.`,
        `${writtenDivisor(p)} → cut every bar into ${stripsName(d)}.`,
      ])
    case 'divisorShade':
      return say([
        `Shade the same amount as the bars above: ${written}.`,
        `${written} is ${n} ${stripsName(d, n)} → shade ${plural(n, 'strip')}.`,
      ])
    case 'group':
      return say([
        `Tap ${plural(size, 'shaded strip')} side by side, then tap the bracket to make a group of ${writtenDivisor(p)}. Keep going until no group fits.`,
        `Each group is ${plural(size, 'strip')}. ${n} strips make ${plural(groups, 'group')}.`,
      ])
    case 'leftoverCut':
      return say([
        `A group is ${plural(size, 'strip')}. Cut the group bar so each strip is one of them.`,
        `A group is ${plural(size, 'strip')} → cut the group bar into ${stripsName(size)}.`,
      ])
    case 'leftoverShade':
      return say([
        `Shade as many strips as are left over.`,
        `${plural(left, 'strip')} ${left === 1 ? 'is' : 'are'} left over → shade ${left} of the ${size}.`,
      ])
    default:
      return null
  }
}

// ——— Watch mode ———

/** What Watch mode needs from the problem on screen. */
export type DivisionPlayer = {
  /** Dividend bars and Divisor bars: the row being built. */
  bars(): Bar[]
  addBar(): void
  removeBar(): void
  cut(bar: number, delta: number): void
  /** Dividend shade and Divisor shade: shades one strip. */
  shadeStrip(bar: number, strip: number): void
  /** Group: taps a strip into the group being made, counted across the divisor row. */
  tapStrip(index: number): void
  /** Group: presses the bracket of the group being made, once it holds a whole group. */
  makeGroup(): void
  groups(): number
  /** Leftover cut: ‹ or › under the group bar. */
  cutGroupBar(delta: number): void
  /** Leftover cut and Leftover shade: the group bar as it stands. */
  groupBar(): Bar
  /** Leftover shade: shades one of the group bar's strips. */
  shadeGroupStrip(strip: number): void
  confirm(): void
  start(): void
  next(): void
  wait(ms: number): Promise<void>
  /** False once the student has gone Back, so the rest of the step is dropped. */
  current(): boolean
}

/** Plays one step from wherever it stands to the step's own button. */
export async function playDivisionStep(step: DivisionStep, p: Division, player: DivisionPlayer): Promise<void> {
  const done = async (ms: number) => {
    await player.wait(ms)
    if (player.current()) player.confirm()
  }
  switch (step) {
    case 'question':
      return player.start()
    case 'dividendBars': {
      const want = barCount(p.dividend)
      await player.wait(250)
      for (let n = 0; player.bars().length !== want; n += 1) {
        if (!player.current()) return
        if (player.bars().length < want) player.addBar()
        else player.removeBar()
        await player.wait(ramp(n, 480, 0.9, 240))
      }
      const D = dividendDenominator(p.dividend)
      if (D > 1) await cutTo(player, want - 1, D)
      return done(300)
    }
    case 'divisorBars': {
      await player.wait(250)
      for (let bar = 0; bar < player.bars().length; bar++) {
        if (!player.current()) return
        await cutTo(player, bar, p.divisor.denominator)
      }
      return done(300)
    }
    case 'dividendShade':
    case 'divisorShade': {
      // Left to right: every whole bar, then the fraction part.
      await player.wait(200)
      const bars = player.bars()
      const amount =
        step === 'dividendShade'
          ? dividendInStrips(p, bars[bars.length - 1].denominator)
          : { whole: Math.floor(stripsInDivisor(p) / p.divisor.denominator), part: stripsInDivisor(p) % p.divisor.denominator }
      const target = packed(bars, amount)
      let n = 0
      for (let bar = 0; bar < bars.length; bar++) {
        for (const strip of target[bar].shaded) {
          if (!player.current()) return
          if (player.bars()[bar].shaded.has(strip)) continue
          player.shadeStrip(bar, strip)
          await player.wait(ramp(n++, 420, 0.88, 140))
        }
      }
      return done(400)
    }
    case 'group': {
      const { groups, size } = quotientOf(p)
      await player.wait(250)
      // Group by group: tap each strip, counting, then press the bracket.
      for (let g = player.groups(); g < groups; g = player.groups()) {
        for (let k = 0; k < size; k++) {
          if (!player.current()) return
          player.tapStrip(g * size + k)
          await player.wait(ramp(g, 360, 0.85, groups > 24 ? 50 : 130))
        }
        if (!player.current()) return
        player.makeGroup()
        await player.wait(ramp(g, 650, 0.85, groups > 24 ? 90 : 260))
      }
      return done(350)
    }
    case 'leftoverCut': {
      // The camera zooms in on the leftover first.
      const { size } = quotientOf(p)
      await player.wait(900)
      for (let n = 0; player.groupBar().denominator !== size; n += 1) {
        if (!player.current()) return
        player.cutGroupBar(player.groupBar().denominator < size ? 1 : -1)
        await player.wait(ramp(n, 380, 0.9, 180))
      }
      return done(300)
    }
    case 'leftoverShade': {
      const { left } = quotientOf(p)
      await player.wait(300)
      for (let k = 0; k < left; k++) {
        if (!player.current()) return
        if (!player.groupBar().shaded.has(k)) player.shadeGroupStrip(k)
        await player.wait(ramp(k, 420, 0.88, 160))
      }
      return done(400)
    }
    case 'answer':
      return player.next()
  }
}

async function cutTo(player: DivisionPlayer, bar: number, denominator: number) {
  for (let n = 0; player.bars()[bar].denominator !== denominator; n += 1) {
    if (!player.current()) return
    player.cut(bar, player.bars()[bar].denominator < denominator ? 1 : -1)
    await player.wait(ramp(n, 380, 0.9, 180))
  }
}
