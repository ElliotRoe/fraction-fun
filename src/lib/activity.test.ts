import { describe, expect, it } from 'vitest'
import {
  decodeStudent,
  encodeStudent,
  fromOldLink,
  fromStored,
  isOldLink,
  isReady,
  itemFor,
  newActivity,
  studentProblems,
  toStored,
  type FractionActivity,
} from './activity'
import { backupFileName, makeBackup, readBackup, restoreBackup, type KeyValueStore } from './backup'
import { DEFAULT_PLAN, fitRange, makeProblems, MAX_PROBLEMS, parsePlan, planFits, SET_SIZE } from './plan'
import { isValidProblem } from './problem'
import { seeded } from './random'
import { routeFor } from './route'

const params = (query: string) => new URLSearchParams(query)

const activity = (changes: Partial<FractionActivity> = {}): FractionActivity => ({
  ...(newActivity('fractionOfWhole', seeded(1)) as FractionActivity),
  ...changes,
})

describe('making problems from the settings', () => {
  it('starts with 5 problems, denominators 2–6 and wholes up to 30', () => {
    expect(SET_SIZE).toBe(5)
    expect(DEFAULT_PLAN).toEqual({ denominators: [2, 6], wholes: [2, 30], unitOnly: false })
    expect(newActivity('fractionOfWhole').problems).toHaveLength(5)
  })

  it('only makes real problems inside the ranges', () => {
    const plan = { denominators: [3, 5] as [number, number], wholes: [10, 40] as [number, number], unitOnly: false }
    for (const p of makeProblems(plan, 200, seeded(7))) {
      expect(isValidProblem(p)).toBe(true)
      expect(p.denominator).toBeGreaterThanOrEqual(3)
      expect(p.denominator).toBeLessThanOrEqual(5)
      expect(p.whole).toBeGreaterThanOrEqual(10)
      expect(p.whole).toBeLessThanOrEqual(40)
    }
  })

  it('keeps every numerator at 1 for unit fractions only', () => {
    const problems = makeProblems({ ...DEFAULT_PLAN, unitOnly: true }, 50, seeded(3))
    expect(problems.every((p) => p.numerator === 1)).toBe(true)
  })

  it("doesn't repeat a problem until the settings run out of new ones", () => {
    // Halves of 2 or 4, unit only: just two problems.
    const plan = { denominators: [2, 2] as [number, number], wholes: [2, 4] as [number, number], unitOnly: true }
    const problems = makeProblems(plan, 4, seeded(5))
    expect(new Set(problems.slice(0, 2).map((p) => p.whole))).toEqual(new Set([2, 4]))
    expect(problems).toHaveLength(4)
  })

  it('makes nothing when nothing fits', () => {
    const plan = { denominators: [7, 7] as [number, number], wholes: [2, 6] as [number, number], unitOnly: false }
    expect(planFits(plan)).toBe(false)
    expect(makeProblems(plan, 5)).toEqual([])
  })

  it('makes the same set from the same seed', () => {
    expect(makeProblems(DEFAULT_PLAN, 5, seeded(42))).toEqual(makeProblems(DEFAULT_PLAN, 5, seeded(42)))
  })

  it('keeps ranges in order and inside their limits', () => {
    expect(fitRange([9, 3], [2, 12])).toEqual([3, 9])
    expect(fitRange([0, 99], [2, 12])).toEqual([2, 12])
    expect(fitRange([NaN, 4.6], [2, 12])).toEqual([2, 5])
  })

  it('reads odd settings back as the default', () => {
    expect(parsePlan(null)).toEqual(DEFAULT_PLAN)
    expect(parsePlan({ d: [5, 3], w: [100, 1], u: 1 })).toEqual({ denominators: [3, 5], wholes: [2, 60], unitOnly: true })
  })
})

describe('items', () => {
  it('uses one item for every problem, or each in turn for Mixed', () => {
    expect([0, 1, 7].map((i) => itemFor('pizza', i))).toEqual(['pizza', 'pizza', 'pizza'])
    expect([0, 1, 2, 3, 4, 5, 6].map((i) => itemFor('mixed', i))).toEqual([
      'donut',
      'pizza',
      'cookie',
      'cake',
      'watermelon',
      'cheese',
      'donut',
    ])
  })
})

describe('the stored form', () => {
  it('round-trips an activity', () => {
    const a = activity({ title: 'Friday', item: 'mixed', mode: 'watch', perStudent: true })
    expect(fromStored(JSON.parse(JSON.stringify(toStored(a))))).toEqual(a)
  })

  it('leaves the defaults out', () => {
    const stored = toStored(activity())
    expect(stored).not.toHaveProperty('i')
    expect(stored).not.toHaveProperty('m')
    expect(stored).not.toHaveProperty('r')
    expect(stored).not.toHaveProperty('t')
  })

  it("keeps a teacher's half-typed problem, but a student's copy drops it", () => {
    const a = activity({ problems: [{ numerator: 1, denominator: 4, whole: 20 }, { numerator: 1, denominator: NaN, whole: 22 }] })
    const stored = JSON.parse(JSON.stringify(toStored(a)))
    expect(stored.p[1]).toEqual([1, null, 22])
    expect(fromStored(stored)?.problems).toHaveLength(2)
    expect(fromStored(stored, { forStudent: true })?.problems).toEqual([{ numerator: 1, denominator: 4, whole: 20 }])
    expect(isReady(a)).toBe(false)
  })

  it('holds at most 20 problems', () => {
    const problems = makeProblems(DEFAULT_PLAN, 30, seeded(2))
    expect(fromStored(toStored(activity({ problems })))?.problems).toHaveLength(MAX_PROBLEMS)
  })

  it("doesn't read a kind it doesn't know", () => {
    expect(fromStored({ ...toStored(activity()), t: 'z' })).toBeNull()
    expect(fromStored('nonsense')).toBeNull()
  })
})

describe('the student link', () => {
  it('round-trips through ?a=', async () => {
    const a = activity({ title: 'Quarters', item: 'cheese' })
    const text = await encodeStudent(a)
    expect(text.startsWith('F1')).toBe(true)
    expect(text).toMatch(/^[A-Za-z0-9_-]+$/)
    const back = await decodeStudent(text)
    expect(back?.problems).toEqual(a.problems)
    expect(back?.title).toBe('Quarters')
    expect(back?.kind === 'fractionOfWhole' && back.item).toBe('cheese')
  })

  it('carries the settings only with Randomize per student', async () => {
    const fixed = await decodeStudent(await encodeStudent(activity({ plan: { ...DEFAULT_PLAN, unitOnly: true } })))
    expect(fixed?.plan).toEqual(DEFAULT_PLAN)
    const own = await decodeStudent(await encodeStudent(activity({ perStudent: true, plan: { ...DEFAULT_PLAN, unitOnly: true } })))
    expect(own?.plan.unitOnly).toBe(true)
  })

  it("doesn't open a broken link", async () => {
    expect(await decodeStudent('F1abc')).toBeNull()
    expect(await decodeStudent('X1abc')).toBeNull()
    expect(await decodeStudent('')).toBeNull()
  })

  it("gives each student their own set with Randomize per student, the same on reload", () => {
    const a = activity({ perStudent: true, plan: { ...DEFAULT_PLAN, unitOnly: true } })
    const mine = studentProblems(a, seeded(11))
    expect(mine).toHaveLength(a.problems.length)
    expect(mine.every((p) => p.numerator === 1)).toBe(true)
    expect(studentProblems(a, seeded(11))).toEqual(mine)
    expect(studentProblems(activity(), seeded(11))).toEqual(activity().problems)
  })
})

describe('old one-problem links', () => {
  it('are recognised by any of their params', () => {
    expect(isOldLink(params('n=1&d=4&of=20'))).toBe(true)
    expect(isOldLink(params('mode=watch'))).toBe(true)
    expect(isOldLink(params('item=pizza'))).toBe(true)
    expect(isOldLink(params(''))).toBe(false)
    expect(isOldLink(params('a=F1xyz'))).toBe(false)
  })

  it('open as an activity of one problem, read as they always were', () => {
    const a = fromOldLink(params('n=3&d=4&of=24&item=pizza&mode=watch'))
    expect(a.problems).toEqual([{ numerator: 3, denominator: 4, whole: 24 }])
    expect(a.item).toBe('pizza')
    expect(a.mode).toBe('watch')
    expect(a.perStudent).toBe(false)
    expect(fromOldLink(params('n=9&d=4&of=20')).problems).toEqual([{ numerator: 1, denominator: 4, whole: 20 }])
  })
})

describe('pages', () => {
  it('finds the page for each address', () => {
    expect(routeFor('/', '')).toEqual({ page: 'home' })
    expect(routeFor('/edit/abc-123', '')).toEqual({ page: 'edit', id: 'abc-123' })
    expect(routeFor('/activity', '?a=F1x')).toEqual({ page: 'activity' })
    expect(routeFor('/settings/', '')).toEqual({ page: 'settings' })
    expect(routeFor('/about', '')).toEqual({ page: 'about' })
    expect(routeFor('/privacy', '')).toEqual({ page: 'privacy' })
  })

  it('opens old links on the student page and sends /teacher home', () => {
    expect(routeFor('/', '?n=1&d=4&of=20&mode=watch')).toEqual({ page: 'activity' })
    expect(routeFor('/teacher', '?n=1&d=4&of=20')).toEqual({ page: 'redirect', to: '/' })
    expect(routeFor('/nowhere', '')).toEqual({ page: 'redirect', to: '/' })
  })
})

describe('backup', () => {
  function memory(entries: Record<string, string> = {}): KeyValueStore & { data: Map<string, string> } {
    const data = new Map(Object.entries(entries))
    return {
      data,
      get length() {
        return data.size
      },
      key: (i) => [...data.keys()][i] ?? null,
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => void data.set(k, v),
      removeItem: (k) => void data.delete(k),
    }
  }

  it("keeps only Fraction Fun's own keys", () => {
    const backup = makeBackup(memory({ 'fraction-fun:activities': '[]', 'fraction-fun:muted': '1', other: 'x' }))
    expect(backup.localStorage).toEqual({ 'fraction-fun:activities': '[]', 'fraction-fun:muted': '1' })
    expect(backupFileName(new Date('2026-12-01T10:00:00Z'))).toBe('fraction-fun-backup-2026-12-01.json')
  })

  it('restores a backup over what was there', () => {
    const store = memory({ 'fraction-fun:activities': '[1]', other: 'x' })
    const read = readBackup(JSON.stringify(makeBackup(memory({ 'fraction-fun:muted': '1' }))))
    if (!('backup' in read)) throw new Error(read.problem)
    restoreBackup(store, read.backup)
    expect(Object.fromEntries(store.data)).toEqual({ 'fraction-fun:muted': '1', other: 'x' })
  })

  it("says why a file can't be used", () => {
    expect(readBackup('not json')).toEqual({ problem: 'This backup could not be read.' })
    expect(readBackup('{"format":"something-else"}')).toEqual({ problem: "This file isn't a Fraction Fun backup." })
    expect(readBackup('{"format":"fraction-fun-account","version":9,"localStorage":{}}')).toHaveProperty('problem')
  })
})
