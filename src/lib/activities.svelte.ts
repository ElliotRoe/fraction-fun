// The teacher's activities, kept in this browser on their own device (docs/adr/0003).
// Nothing leaves the browser. Each activity is stored in the same compact form the
// student link uses, and read back through the same checks, so a stale or hand-edited
// entry can shift an activity but never break it. Every change is saved as it happens;
// there is no Save button.

import { fromStored, newActivity, toStored, type Activity } from './activity'
import type { KindName } from './kinds'

/** Everything Fraction Fun keeps in the browser starts with this (the sound setting too). */
export const PREFIX = 'fraction-fun:'
const LIST_KEY = `${PREFIX}activities`

export type SavedActivity = Activity & {
  id: string
  /** When it was last changed, for ordering the list. */
  savedAt: number
  /**
   * The problems were changed by hand since the settings last made them, so making a
   * new set asks first. Kept with the activity in this browser, not in the student link.
   */
  edited?: boolean
}

type Stored = { id: string; savedAt: number; edited?: boolean; activity: unknown }

/** Set when this browser has never kept a list, so the starter activity is saved once. */
let firstVisit = false

export const store = $state<{ list: SavedActivity[] }>({ list: load() })
if (firstVisit) persist()

function newId(): string {
  return crypto.randomUUID?.() ?? `a${Date.now()}${Math.random().toString(36).slice(2, 8)}`
}

function load(): SavedActivity[] {
  const raw = read(LIST_KEY)
  const list: SavedActivity[] = []
  // A teacher's first visit opens on one ready-made Fraction of a whole activity, so
  // there's something to open, edit or share straight away. It's made once: after
  // that the list is theirs, and deleting it leaves it deleted.
  if (raw === null) {
    firstVisit = true
    return [starterActivity()]
  }
  if (!Array.isArray(raw)) return list
  for (const s of raw as Stored[]) {
    const activity = fromStored(s?.activity)
    if (activity && typeof s.id === 'string') {
      list.push({ ...activity, id: s.id, savedAt: Number(s.savedAt) || 0, edited: s.edited === true })
    }
  }
  return list
}

function starterActivity(): SavedActivity {
  return { ...newActivity('fractionOfWhole'), title: 'Example activity', id: newId(), savedAt: Date.now() }
}

export const getActivity = (id: string): SavedActivity | undefined => store.list.find((a) => a.id === id)

export function createActivity(kindName: KindName): SavedActivity {
  const activity: SavedActivity = { ...newActivity(kindName), id: newId(), savedAt: Date.now() }
  store.list = [activity, ...store.list]
  persist()
  return activity
}

/** Save an activity the editor has changed in place. */
export function saveActivity(id: string) {
  const activity = getActivity(id)
  if (!activity) return
  activity.savedAt = Date.now()
  persist()
}

export function deleteActivity(id: string) {
  store.list = store.list.filter((a) => a.id !== id)
  persist()
}

/** Newest first: the one a teacher touched last is most likely the one they want. */
export const sortedActivities = (): SavedActivity[] => [...store.list].sort((a, b) => b.savedAt - a.savedAt)

/** The activity as it stands, without the editor's bookkeeping. */
export function snapshot(a: SavedActivity): Activity {
  const { id: _id, savedAt: _savedAt, edited: _edited, ...activity } = $state.snapshot(a) as SavedActivity
  return activity
}

function persist() {
  write(
    LIST_KEY,
    store.list.map(
      (a): Stored => ({
        id: a.id,
        savedAt: a.savedAt,
        ...(a.edited ? { edited: true } : {}),
        activity: toStored(snapshot(a)),
      }),
    ),
  )
}

// Storage can be unavailable or full, as in a private window or on a locked-down school
// device. Reads fall back to nothing and writes may fail; the editor still works for
// this visit.
function read(key: string): unknown {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Nothing useful to do.
  }
}
