// Dividing fractions' problem settings, and making a problem set from them. Every
// problem made is in simplest form, and its dividend can be written in the divisor's
// strips (the dividend's denominator divides the divisor's), so the bars line up.

import { fitRange, type Range } from './plan'
import { formatFactor, type Factor } from './product'
import { MAX_BARS, MAX_DENOMINATOR, quotientOf, type DivisionRow } from './division'

export type DivisionPlan = {
  /** The dividend's wholes: 0 to 10. 0 makes a fraction, with Fraction part on. */
  wholes: Range
  /** The dividend has a fraction part (3/4, 1 1/2), not only wholes. */
  fraction: boolean
  /** The divisor's denominator: 1 to 12. */
  divisorDenominators: Range
  /** Every divisor is a unit fraction, so every quotient is a whole number. On to start with. */
  unitOnly: boolean
  /** Any divisor, but every quotient is a whole number: no Leftover step. */
  noLeftovers: boolean
}

export const DEFAULT_DIVISION_PLAN: DivisionPlan = {
  wholes: [1, 4],
  fraction: false,
  divisorDenominators: [2, 6],
  unitOnly: true,
  noLeftovers: false,
}

export const DIVIDEND_WHOLE_LIMITS: Range = [0, MAX_BARS]
export const DIVISOR_DENOMINATOR_LIMITS: Range = [1, MAX_DENOMINATOR]

export function parseDivisionPlan(data: unknown): DivisionPlan {
  const d = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>
  const range = (value: unknown, fallback: Range, limits: Range): Range =>
    Array.isArray(value) && value.length === 2 ? fitRange([Number(value[0]), Number(value[1])], limits) : fallback
  return {
    wholes: range(d.w, DEFAULT_DIVISION_PLAN.wholes, DIVIDEND_WHOLE_LIMITS),
    fraction: d.f === 1,
    divisorDenominators: range(d.d, DEFAULT_DIVISION_PLAN.divisorDenominators, DIVISOR_DENOMINATOR_LIMITS),
    // On unless switched off, as it starts on.
    unitOnly: d.u !== 0,
    noLeftovers: d.l === 1,
  }
}

export function storeDivisionPlan(plan: DivisionPlan): Record<string, unknown> {
  return {
    w: plan.wholes,
    d: plan.divisorDenominators,
    ...(plan.fraction ? { f: 1 } : {}),
    ...(plan.unitOnly ? {} : { u: 0 }),
    ...(plan.noLeftovers ? { l: 1 } : {}),
  }
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)

/** Every dividend the plan allows that lines up with divisors cut into `d` strips. */
function dividends(plan: DivisionPlan, d: number): Factor[] {
  const out: Factor[] = []
  const [lo, hi] = plan.wholes
  for (let whole = lo; whole <= hi; whole++) {
    if (!plan.fraction) {
      if (whole >= 1) out.push({ whole, numerator: 0, denominator: 1 })
      continue
    }
    if (whole + 1 > MAX_BARS) continue
    // The fraction part's denominator divides the divisor's, and is in simplest form.
    for (let D = 2; D <= d; D++) {
      if (d % D) continue
      for (let n = 1; n < D; n++) if (gcd(n, D) === 1) out.push({ whole, numerator: n, denominator: D })
    }
  }
  return out
}

/** Every problem the plan allows, grouped by the divisor's denominator so each gets a fair chance. */
function choices(plan: DivisionPlan): DivisionRow[][] {
  const groups: DivisionRow[][] = []
  const [lo, hi] = plan.divisorDenominators
  for (let d = lo; d <= hi; d++) {
    const group: DivisionRow[] = []
    const numerators = plan.unitOnly ? [1] : Array.from({ length: d }, (_, i) => i + 1).filter((c) => gcd(c, d) === 1)
    for (const c of numerators) {
      if (c === d && d > 1) continue
      const divisor: Factor = { whole: 0, numerator: c, denominator: d }
      for (const dividend of dividends(plan, d)) {
        if (plan.noLeftovers && quotientOf({ dividend, divisor }).left) continue
        group.push({ a: formatFactor(dividend), b: formatFactor(divisor) })
      }
    }
    if (group.length) groups.push(group)
  }
  return groups
}

/** True when the plan allows at least one problem. */
export const divisionPlanFits = (plan: DivisionPlan) => choices(plan).length > 0

/**
 * `count` problems from the plan, in random order. A problem only repeats once the plan
 * has run out of new ones. Empty when nothing fits.
 */
export function makeDivisionRows(plan: DivisionPlan, count: number, random: () => number = Math.random): DivisionRow[] {
  const groups = choices(plan)
  if (!groups.length) return []
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]
  const total = groups.reduce((s, g) => s + g.length, 0)
  const key = (r: DivisionRow) => `${r.a}÷${r.b}`
  const rows: DivisionRow[] = []
  for (let i = 0; i < count; i++) {
    const recent = new Set(rows.slice(rows.length - (rows.length % total)).map(key))
    let next = pick(pick(groups))
    for (let tries = 0; tries < 30 && recent.has(key(next)); tries++) next = pick(pick(groups))
    rows.push(next)
  }
  return rows
}
