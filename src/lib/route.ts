// The site's pages, by address. Every address loads the same single-page app
// (vercel.json rewrites them to index.html), and this picks the page to show.
// Links between pages are ordinary links that load the page afresh.

import { isOldLink } from './activity'

export type Route =
  | { page: 'home' }
  | { page: 'edit'; id: string }
  | { page: 'activity' }
  | { page: 'settings' }
  | { page: 'about' }
  | { page: 'privacy' }
  /** Somewhere else, such as the old `/teacher`: go there instead. */
  | { page: 'redirect'; to: string }

export function routeFor(pathname: string, search: string): Route {
  const path = pathname.replace(/\/+$/, '') || '/'
  // Old one-problem links (`/?n=1&d=4&of=20`) are pasted in Google Classroom: they still
  // open the student page.
  if (path === '/') return isOldLink(new URLSearchParams(search)) ? { page: 'activity' } : { page: 'home' }
  const edit = path.match(/^\/edit\/([^/]+)$/)
  if (edit) return { page: 'edit', id: decodeURIComponent(edit[1]) }
  if (path === '/activity') return { page: 'activity' }
  if (path === '/settings') return { page: 'settings' }
  if (path === '/about') return { page: 'about' }
  if (path === '/privacy') return { page: 'privacy' }
  return { page: 'redirect', to: '/' }
}
