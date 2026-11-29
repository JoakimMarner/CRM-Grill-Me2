import type { Schemas } from '@/api/client'

/** A Contact Role's display name; an Inactive Contact Role is marked "(inactive)". */
export const contactRoleLabel = (role: Schemas['ContactRole']) =>
  role.active ? role.name : `${role.name} (inactive)`
