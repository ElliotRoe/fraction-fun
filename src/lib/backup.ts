// Account backup: everything Fraction Fun keeps in this browser, as one file a teacher
// can download and restore here or in another browser: their activities and the sound
// setting. It's all in localStorage under one prefix, as text.

const PREFIX = 'fraction-fun:'
const FORMAT = 'fraction-fun-account'
const VERSION = 1

export type Backup = {
  format: typeof FORMAT
  version: number
  createdAt: string
  localStorage: Record<string, string>
}

/** The parts of Storage this needs, so tests can pass a plain object. */
export type KeyValueStore = {
  readonly length: number
  key(index: number): string | null
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

function ownKeys(store: KeyValueStore): string[] {
  const keys: string[] = []
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i)
    if (key?.startsWith(PREFIX)) keys.push(key)
  }
  return keys
}

export function makeBackup(store: KeyValueStore, now = new Date()): Backup {
  const data: Record<string, string> = {}
  for (const key of ownKeys(store)) data[key] = store.getItem(key) ?? ''
  return { format: FORMAT, version: VERSION, createdAt: now.toISOString(), localStorage: data }
}

export function backupFileName(now = new Date()): string {
  return `fraction-fun-backup-${now.toISOString().slice(0, 10)}.json`
}

/** A backup read from a file, or a plain reason it can't be used. */
export function readBackup(text: string): { backup: Backup } | { problem: string } {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { problem: 'This backup could not be read.' }
  }
  const d = data as Partial<Backup> | null
  if (!d || typeof d !== 'object' || d.format !== FORMAT) {
    return { problem: "This file isn't a Fraction Fun backup." }
  }
  if (typeof d.version !== 'number' || d.version > VERSION) {
    return { problem: 'This backup is from a newer version of Fraction Fun. Reload the page and try again.' }
  }
  const entries = Object.entries(d.localStorage ?? {})
  if (entries.some(([k, v]) => !k.startsWith(PREFIX) || typeof v !== 'string')) {
    return { problem: 'This backup could not be read.' }
  }
  return { backup: { ...(d as Backup), format: FORMAT, localStorage: Object.fromEntries(entries) } }
}

/**
 * Replace everything Fraction Fun keeps in this browser with the backup. If writing
 * fails partway, what was there before is put back.
 */
export function restoreBackup(store: KeyValueStore, backup: Backup): void {
  const before = makeBackup(store).localStorage
  try {
    for (const key of ownKeys(store)) store.removeItem(key)
    for (const [key, value] of Object.entries(backup.localStorage)) store.setItem(key, value)
  } catch (error) {
    for (const key of ownKeys(store)) store.removeItem(key)
    for (const [key, value] of Object.entries(before)) store.setItem(key, value)
    throw error
  }
}
