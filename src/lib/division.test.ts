import { describe, expect, it } from 'vitest'
import { decodeStudent, encodeStudent, fromStored, isReady, newActivity, studentProblems, toStored, type DivisionActivity } from './activity'
import {
  barCount,
  divisionIssues,
  divisionLines,
  parseDividend,
  parseDivisionRow,
  quotientFactor,
  quotientOf,
  shadesDividend,
  stripsInDivisor,
  type Bar,
  type Division,
} from './division'
import {
  DEFAULT_DIVISION_PLAN,
  divisionPlanFits,
  makeDivisionRows,
  parseDivisionPlan,
  storeDivisionPlan,
  type DivisionPlan,
} from './divisionPlan'
import {
  dividendBarsWrong,
  divisionHint,
  divisionStepsFor,
  divisorBarsRight,
  divisorShadeRight,
  groupQuestion,
  leftoverCutRight,
  leftoverShadeRight,
  packed,
  playDivisionStep,
  type DivisionPlayer,
} from './divisionSteps'
import { seeded } from './random'

const division = (a: string, b: string): Division => {
  const p = parseDivisionRow({ a, b })
  if (!p) throw new Error(`${a} ÷ ${b} isn't a problem`)
  return p
}
const bar = (denominator: number, shaded: number[] = []): Bar => ({ denominator, shaded: new Set(shaded) })
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)

describe('reading a dividend', () => {
  it('reads whole numbers as uncut bars, 1 included', () => {
    expect(parseDividend('2')).toEqual({ whole: 2, numerator: 0, denominator: 1 })
    expect(parseDividend('1')).toEqual({ whole: 1, numerator: 0, denominator: 1 })
    expect(parseDividend('1/1')).toEqual({ whole: 1, numerator: 0, denominator: 1 })
  })

  it('reads fractions and mixed numbers', () => {
    expect(parseDividend('3/4')).toEqual({ whole: 0, numerator: 3, denominator: 4 })
    expect(parseDividend('1 1/2')).toEqual({ whole: 1, numerator: 1, denominator: 2 })
  })
})

describe('what makes a problem', () => {
  it('takes a whole, fraction or mixed dividend over a divisor up to 1', () => {
    for (const [a, b] of [['2', '3/4'], ['3/4', '1/8'], ['1 1/2', '1/4'], ['10', '1/12'], ['3', '1'], ['2', '4/4']]) {
      expect(divisionIssues({ a, b }), `${a} ÷ ${b}`).toEqual([])
    }
  })

  it('flags a dividend that won’t line up with the divisor’s strips', () => {
    expect(divisionIssues({ a: '1 1/2', b: '3/4' })).toEqual([])
    expect(divisionIssues({ a: '1 1/3', b: '3/4' })).toMatchObject([{ side: 'both' }])
    expect(divisionIssues({ a: '1/2', b: '1/3' })).toMatchObject([{ side: 'both' }])
  })

  it('flags a divisor over 1, and offers a dividend over one as a mixed number', () => {
    expect(divisionIssues({ a: '2', b: '5/4' })).toMatchObject([{ side: 'b' }])
    expect(divisionIssues({ a: '2', b: '1 1/2' })).toMatchObject([{ side: 'b' }])
    expect(divisionIssues({ a: '7/2', b: '1/2' })).toMatchObject([{ side: 'a', suggestion: '3 1/2' }])
  })

  it('takes up to 10 wholes', () => {
    expect(divisionIssues({ a: '9 1/2', b: '1/2' })).toEqual([])
    expect(divisionIssues({ a: '10 1/2', b: '1/2' })).toMatchObject([{ side: 'a' }])
    expect(divisionIssues({ a: '11', b: '1/2' })).toMatchObject([{ side: 'a' }])
  })

  it('flags blanks, zeros and nonsense', () => {
    expect(divisionIssues({ a: '', b: '' })).toMatchObject([{ side: 'a' }, { side: 'b' }])
    expect(divisionIssues({ a: '0', b: '1/2' })).toMatchObject([{ side: 'a' }])
    expect(divisionIssues({ a: '2', b: '0/4' })).toMatchObject([{ side: 'b' }])
    expect(divisionIssues({ a: 'two', b: '1/13' })).toMatchObject([{ side: 'a' }, { side: 'b' }])
  })
})

describe('the model', () => {
  it('counts the dividend in the divisor’s strips, and the groups that fit', () => {
    const p = division('2', '3/4')
    expect(barCount(p.dividend)).toBe(2)
    expect(stripsInDivisor(p)).toBe(8)
    expect(quotientOf(p)).toEqual({ groups: 2, left: 2, size: 3 })
    expect(quotientFactor(p)).toEqual({ whole: 2, numerator: 2, denominator: 3 })
  })

  it('handles a fraction dividend and a whole quotient', () => {
    const p = division('1 1/2', '1/4')
    expect(barCount(p.dividend)).toBe(2)
    expect(stripsInDivisor(p)).toBe(6)
    expect(quotientFactor(p)).toEqual({ whole: 6, numerator: 0, denominator: 1 })
  })

  it('writes the answer as the glossary does', () => {
    expect(divisionLines(division('2', '3/4')).equation).toBe('2 ÷ 3/4 = 8/4 ÷ 3/4 = 8 ÷ 3 = 2 2/3')
    expect(divisionLines(division('3/4', '1/4')).equation).toBe('3/4 ÷ 1/4 = 3 ÷ 1 = 3')
    expect(divisionLines(division('1/2', '3/4')).equation).toBe('1/2 ÷ 3/4 = 2/4 ÷ 3/4 = 2 ÷ 3 = 2/3')
    expect(divisionLines(division('2', '3/4')).working).toBe('8 fourths hold 2 groups of 3 fourths, with 2 of 3 left over.')
  })

  it('compares shading by amount, whatever the bars are cut into', () => {
    const dividend = parseDividend('1 1/2')!
    expect(shadesDividend([bar(1, [0]), bar(2, [0])], dividend)).toBe(true)
    expect(shadesDividend([bar(3, [0, 1, 2]), bar(4, [2, 3])], dividend)).toBe(true)
    expect(shadesDividend([bar(1, [0]), bar(4, [0])], dividend)).toBe(false)
  })
})

describe('steps', () => {
  it('has the Leftover steps only when there is a leftover', () => {
    expect(divisionStepsFor(division('2', '3/4')).slice(-3)).toEqual(['leftoverCut', 'leftoverShade', 'answer'])
    expect(divisionStepsFor(division('2', '1/4'))).not.toContain('leftoverCut')
    expect(divisionStepsFor(division('2', '1/4'))).not.toContain('leftoverShade')
    expect(divisionStepsFor(division('2', '2/3'))).toEqual([
      'question',
      'dividendBars',
      'dividendShade',
      'divisorBars',
      'divisorShade',
      'group',
      'answer',
    ])
  })

  it('asks the Group question', () => {
    expect(groupQuestion(division('2', '3/4'))).toBe('How many 3/4s fit in 2?')
  })

  it('checks the dividend’s bars: their number, and the fraction part’s cut', () => {
    const p = division('1 1/2', '1/4')
    expect(dividendBarsWrong(p, [bar(1)])).toBe('count')
    expect(dividendBarsWrong(p, [bar(1), bar(3)])).toBe('fraction')
    expect(dividendBarsWrong(p, [bar(5), bar(4)])).toBeNull()
    expect(divisionHint(p, 'dividendBars', 1, [bar(1), bar(3)])?.text).toMatch(/last bar/)
  })

  it('checks every divisor bar is cut into the divisor’s strips', () => {
    const p = division('2', '3/4')
    expect(divisorBarsRight(p, [bar(4), bar(4)])).toBe(true)
    expect(divisorBarsRight(p, [bar(4), bar(2)])).toBe(false)
  })

  it('checks the divisor shade matches the dividend', () => {
    const p = division('1 1/2', '1/4')
    expect(divisorShadeRight(p, [bar(4, [0, 1, 2, 3]), bar(4, [0, 1])])).toBe(true)
    expect(divisorShadeRight(p, [bar(4, [0, 1, 2, 3]), bar(4, [0])])).toBe(false)
  })

  it('measures the leftover against a group bar cut into a group’s strips', () => {
    const p = division('2', '3/4')
    expect(leftoverCutRight(p, bar(3))).toBe(true)
    expect(leftoverCutRight(p, bar(4))).toBe(false)
    expect(leftoverShadeRight(p, bar(3, [0, 1]))).toBe(true)
    expect(leftoverShadeRight(p, bar(3, [0]))).toBe(false)
    expect(leftoverShadeRight(p, bar(6, [0, 1]))).toBe(false)
  })

  it('packs shading to the left', () => {
    const rows = packed([bar(4, [3]), bar(4, [1, 2])], { whole: 0, part: 3 })
    expect(rows.map((b) => [...b.shaded])).toEqual([[0, 1, 2], []])
  })

  it('makes hints more direct, and pulses at the third', () => {
    const p = division('2', '3/4')
    const first = divisionHint(p, 'divisorShade', 1)!
    const third = divisionHint(p, 'divisorShade', 3)!
    expect(first.pulse).toBe(false)
    expect(third).toMatchObject({ text: '2 is 8 fourths → shade 8 strips.', pulse: true })
  })
})

describe('problem settings', () => {
  const rows = (plan: Partial<DivisionPlan>, count = 60) =>
    makeDivisionRows({ ...DEFAULT_DIVISION_PLAN, ...plan }, count, seeded(7))

  it('makes problems that are valid and in simplest form', () => {
    for (const plan of [
      {},
      { fraction: true, wholes: [0, 3] as [number, number] },
      { unitOnly: false, divisorDenominators: [1, 12] as [number, number] },
      { unitOnly: false, fraction: true, wholes: [0, 10] as [number, number], divisorDenominators: [2, 12] as [number, number] },
    ]) {
      for (const row of rows(plan)) {
        const p = parseDivisionRow(row)
        expect(p, `${row.a} ÷ ${row.b}`).not.toBeNull()
        const { dividend, divisor } = p!
        if (dividend.numerator) expect(gcd(dividend.numerator, dividend.denominator)).toBe(1)
        expect(gcd(divisor.numerator, divisor.denominator)).toBe(1)
      }
    }
  })

  it('makes only unit divisors to start with', () => {
    for (const row of rows({})) expect(row.b).toMatch(/^1\/\d+$/)
  })

  it('makes no leftovers when asked', () => {
    const made = rows({ unitOnly: false, noLeftovers: true, fraction: true, wholes: [0, 4] })
    expect(made.some((r) => !/^1\//.test(r.b))).toBe(true)
    for (const row of made) expect(quotientOf(parseDivisionRow(row)!).left).toBe(0)
  })

  it('makes fractions with 0 wholes, only with Fraction part on', () => {
    expect(divisionPlanFits({ ...DEFAULT_DIVISION_PLAN, wholes: [0, 0] })).toBe(false)
    for (const row of rows({ fraction: true, wholes: [0, 0] })) expect(row.a).toMatch(/^\d+\/\d+$/)
  })

  it('keeps 10 wholes to 10 bars', () => {
    for (const row of rows({ fraction: true, wholes: [10, 10], divisorDenominators: [12, 12] })) expect(row).toBeUndefined()
    expect(rows({ wholes: [10, 10], divisorDenominators: [12, 12] }, 3)).toEqual([
      { a: '10', b: '1/12' },
      { a: '10', b: '1/12' },
      { a: '10', b: '1/12' },
    ])
  })

  it('reads back what it stores, Unit fractions only on unless switched off', () => {
    const plan: DivisionPlan = { wholes: [0, 6], fraction: true, divisorDenominators: [3, 12], unitOnly: false, noLeftovers: true }
    expect(parseDivisionPlan(storeDivisionPlan(plan))).toEqual(plan)
    expect(parseDivisionPlan(storeDivisionPlan(DEFAULT_DIVISION_PLAN))).toEqual(DEFAULT_DIVISION_PLAN)
    expect(parseDivisionPlan({}).unitOnly).toBe(true)
    expect(parseDivisionPlan({ w: [-4, 40] }).wholes).toEqual([0, 10])
  })
})

describe('activities and links', () => {
  it('starts a ready activity, in blue', () => {
    const a = newActivity('dividing', seeded(1)) as DivisionActivity
    expect(a).toMatchObject({ kind: 'dividing', colour: 'blue' })
    expect(a.problems).toHaveLength(5)
    expect(isReady(a)).toBe(true)
  })

  it('stores with the letter d and reads back', () => {
    const a = newActivity('dividing', seeded(2)) as DivisionActivity
    a.colour = 'green'
    a.problems.push({ a: '1 1/2', b: '' })
    const stored = toStored(a)
    expect(stored.t).toBe('d')
    expect(stored.c).toEqual(['green'])
    expect(fromStored(JSON.parse(JSON.stringify(stored)))).toEqual(a)
  })

  it('carries only real problems to students', async () => {
    const a = newActivity('dividing', seeded(3)) as DivisionActivity
    a.problems = [{ a: '2', b: '3/4' }, { a: '1 1/3', b: '3/4' }]
    const back = (await decodeStudent(await encodeStudent(a))) as DivisionActivity
    expect(back.problems).toEqual([{ a: '2', b: '3/4' }])
    expect(studentProblems(back)).toEqual([division('2', '3/4')])
  })

  it('gives each student a fresh set with Randomize per student', async () => {
    const a = newActivity('dividing', seeded(4)) as DivisionActivity
    a.perStudent = true
    const back = (await decodeStudent(await encodeStudent(a))) as DivisionActivity
    expect(studentProblems(back, seeded(9))).toHaveLength(5)
  })

  it('still reads links of the other kinds', () => {
    expect(fromStored({ n: '', p: [[1, 4, 20]] })?.kind).toBe('fractionOfWhole')
    expect(fromStored({ t: 'm', n: '', p: [['1/2', '1/3']] })?.kind).toBe('multiplying')
    expect(fromStored({ t: 'z', n: '', p: [] })).toBeNull()
  })
})

describe('Watch mode', () => {
  /** A stand-in for the problem screen that does what each action says. */
  function stage(p: Division) {
    let rows: Bar[] = []
    let groups = 0
    /** The strips tapped into the group being made, in order; and each group made. */
    let picked: number[] = []
    const made: number[][] = []
    let groupBar = bar(1)
    let confirms = 0
    const player: DivisionPlayer = {
      bars: () => rows,
      addBar: () => (rows = [...rows, bar(1)]),
      removeBar: () => (rows = rows.slice(0, -1)),
      cut: (i, delta) => (rows = rows.map((b, k) => (k === i ? bar(b.denominator + delta) : b))),
      shadeStrip: (i, s) => (rows = rows.map((b, k) => (k === i ? bar(b.denominator, [...b.shaded, s]) : b))),
      tapStrip: (strip) => picked.push(strip),
      makeGroup: () => {
        made.push(picked)
        picked = []
        groups += 1
      },
      groups: () => groups,
      cutGroupBar: (delta) => (groupBar = bar(groupBar.denominator + delta)),
      groupBar: () => groupBar,
      shadeGroupStrip: (k) => (groupBar = bar(groupBar.denominator, [...groupBar.shaded, k])),
      confirm: () => (confirms += 1),
      start: () => {},
      next: () => {},
      wait: async () => {},
      current: () => true,
    }
    return {
      player,
      rows: () => rows,
      set: (r: Bar[]) => (rows = r),
      groups: () => groups,
      made: () => made,
      groupBar: () => groupBar,
      confirms: () => confirms,
    }
  }

  it('builds, cuts and shades the dividend', async () => {
    const p = division('1 1/2', '1/4')
    const s = stage(p)
    await playDivisionStep('dividendBars', p, s.player)
    expect(dividendBarsWrong(p, s.rows())).toBeNull()
    await playDivisionStep('dividendShade', p, s.player)
    expect(shadesDividend(s.rows(), p.dividend)).toBe(true)
    expect(s.confirms()).toBe(2)
  })

  it('cuts and shades the divisor row, groups it and measures the leftover', async () => {
    const p = division('2', '3/4')
    const s = stage(p)
    s.set([bar(1), bar(1)])
    await playDivisionStep('divisorBars', p, s.player)
    expect(divisorBarsRight(p, s.rows())).toBe(true)
    await playDivisionStep('divisorShade', p, s.player)
    expect(divisorShadeRight(p, s.rows())).toBe(true)
    await playDivisionStep('group', p, s.player)
    expect(s.groups()).toBe(2)
    // Each group's strips tapped one by one, side by side, before its bracket is pressed.
    expect(s.made()).toEqual([
      [0, 1, 2],
      [3, 4, 5],
    ])
    await playDivisionStep('leftoverCut', p, s.player)
    expect(leftoverCutRight(p, s.groupBar())).toBe(true)
    await playDivisionStep('leftoverShade', p, s.player)
    expect(leftoverShadeRight(p, s.groupBar())).toBe(true)
  })
})
