// A minimal hash router: the page lives in `location.hash`, so a reload
// stays on the same page and links are plain `<a href>`.
import { useSyncExternalStore } from 'react'

export type Route =
  | { page: 'companies' }
  | { page: 'newCompany' }
  | { page: 'company'; id: string }
  | { page: 'editCompany'; id: string }

export const href = (route: Route): string => {
  switch (route.page) {
    case 'companies':
      return '#/companies'
    case 'newCompany':
      return '#/companies/new'
    case 'company':
      return `#/companies/${encodeURIComponent(route.id)}`
    case 'editCompany':
      return `#/companies/${encodeURIComponent(route.id)}/edit`
  }
}

export const navigate = (route: Route) => {
  window.location.hash = href(route)
}

/** Unknown paths fall back to the Company list. */
const parse = (hash: string): Route => {
  const [section, id, action] = hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent)
  if (section === 'companies' && id === 'new') return { page: 'newCompany' }
  if (section === 'companies' && id && action === 'edit') return { page: 'editCompany', id }
  if (section === 'companies' && id) return { page: 'company', id }
  return { page: 'companies' }
}

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export const useRoute = (): Route => parse(useSyncExternalStore(subscribe, () => window.location.hash))
