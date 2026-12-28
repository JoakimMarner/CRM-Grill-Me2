import type { Schemas } from '@/api/client'

/** A Contact Role's display name; an Inactive Contact Role is marked "(inactive)". */
export const contactRoleLabel = (contactRole: Schemas['ContactRole']) =>
  contactRole.active ? contactRole.name : `${contactRole.name} (inactive)`
