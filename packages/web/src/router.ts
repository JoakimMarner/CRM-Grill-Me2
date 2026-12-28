// A minimal hash router: the page lives in `location.hash`, so a reload
// stays on the same page and links are plain `<a href>`.
import { useSyncExternalStore } from 'react'

export type Route =
  | { page: 'companies' }
  | { page: 'newCompany' }
  | { page: 'company'; id: string }
  | { page: 'editCompany'; id: string }
  | { page: 'contacts' }
  /** `companyId` preselects the Contact's Company (when adding from a Company's page). */
  | { page: 'newContact'; companyId?: string }
  | { page: 'contact'; id: string }
  | { page: 'editContact'; id: string }
  | { page: 'opportunities' }
  | { page: 'newOpportunity' }
  | { page: 'opportunity'; id: string }
  | { page: 'editOpportunity'; id: string }
  | { page: 'board' }
  | { page: 'forecast' }
  /** Admin settings: Workspace and Pipeline. */
  | { page: 'settings' }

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
    case 'contacts':
      return '#/contacts'
    case 'newContact':
      return route.companyId ? `#/contacts/new/${encodeURIComponent(route.companyId)}` : '#/contacts/new'
    case 'contact':
      return `#/contacts/${encodeURIComponent(route.id)}`
    case 'editContact':
      return `#/contacts/${encodeURIComponent(route.id)}/edit`
    case 'opportunities':
      return '#/opportunities'
    case 'newOpportunity':
      return '#/opportunities/new'
    case 'opportunity':
      return `#/opportunities/${encodeURIComponent(route.id)}`
    case 'editOpportunity':
      return `#/opportunities/${encodeURIComponent(route.id)}/edit`
    case 'board':
      return '#/board'
    case 'forecast':
      return '#/forecast'
    case 'settings':
      return '#/settings'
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
  if (section === 'contacts' && id === 'new') return action ? { page: 'newContact', companyId: action } : { page: 'newContact' }
  if (section === 'contacts' && id && action === 'edit') return { page: 'editContact', id }
  if (section === 'contacts' && id) return { page: 'contact', id }
  if (section === 'contacts') return { page: 'contacts' }
  if (section === 'opportunities' && id === 'new') return { page: 'newOpportunity' }
  if (section === 'opportunities' && id && action === 'edit') return { page: 'editOpportunity', id }
  if (section === 'opportunities' && id) return { page: 'opportunity', id }
  if (section === 'opportunities') return { page: 'opportunities' }
  if (section === 'board') return { page: 'board' }
  if (section === 'forecast') return { page: 'forecast' }
  if (section === 'settings') return { page: 'settings' }
  return { page: 'companies' }
}

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export const useRoute = (): Route => parse(useSyncExternalStore(subscribe, () => window.location.hash))
