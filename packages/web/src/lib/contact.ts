import type { Schemas } from '@/api/client'

/** "First Last", or just the last name when there is no first name. */
export const contactName = (contact: Pick<Schemas['Contact'], 'firstName' | 'lastName'>) =>
  [contact.firstName, contact.lastName].filter(Boolean).join(' ')
