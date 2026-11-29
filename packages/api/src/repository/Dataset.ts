// Everything the Repository stores, as one value. This is also the on-disk
// format of the JSON data file and the shape of the seed.
import {
  Company,
  Contact,
  ContactRole,
  Note,
  Opportunity,
  OpportunityContact,
  Stage,
  StageHistoryEntry,
  User,
  Workspace
} from "@crm/domain"
import { Schema } from "effect"

export const Dataset = Schema.Struct({
  workspaces: Schema.Array(Workspace),
  users: Schema.Array(User),
  companies: Schema.Array(Company),
  contacts: Schema.Array(Contact),
  stages: Schema.Array(Stage),
  opportunities: Schema.Array(Opportunity),
  contactRoles: Schema.Array(ContactRole),
  opportunityContacts: Schema.Array(OpportunityContact),
  /** Oldest first, in the order written. */
  stageHistory: Schema.Array(StageHistoryEntry),
  notes: Schema.Array(Note)
})
export type Dataset = typeof Dataset.Type

/** Dataset <-> pretty-printed JSON text. */
export const DatasetJson = Schema.fromJsonString(Dataset, { space: 2 })
