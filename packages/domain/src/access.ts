// Access rules: the one place that decides "may this User do this".
// Plain TypeScript with no Effect import, so the web app can import it at
// runtime (to offer only allowed actions) while the API enforces the same rule.

interface Actor {
  readonly id: string
  readonly isAdmin: boolean
}

/** A Company, Contact or Opportunity, identified by its Creator. */
interface Created {
  readonly createdBy: string
}

/** Deletes are allowed for the record's Creator or any Admin. */
export const mayDelete = (user: Actor, record: Created): boolean => user.isAdmin || record.createdBy === user.id

/** Only Admins may change their Workspace's configuration: Stages, Contact Roles, name and currency. */
export const mayConfigure = (user: Actor): boolean => user.isAdmin
