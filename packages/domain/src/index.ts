// Shared domain: Effect Schemas for every entity and API payload.
// The API uses these at runtime; the web app only `import type`s from here,
// so no Effect code reaches its bundle. Terms follow GLOSSARY.md.
import { Schema } from "effect"
import { CURRENCIES } from "./currencies.ts"

// ---- ids ----

export const WorkspaceId = Schema.String.pipe(Schema.brand("WorkspaceId"))
export type WorkspaceId = typeof WorkspaceId.Type

export const UserId = Schema.String.pipe(Schema.brand("UserId"))
export type UserId = typeof UserId.Type

// ---- Tenancy ----

/** ISO 4217 currency code, e.g. "EUR". */
export const CurrencyCode = Schema.String.check(Schema.isPattern(/^[A-Z]{3}$/))
export type CurrencyCode = typeof CurrencyCode.Type

export const Workspace = Schema.Struct({
  id: WorkspaceId,
  name: Schema.String,
  currency: CurrencyCode,
  createdAt: Schema.String,
  updatedAt: Schema.String
}).annotate({ identifier: "Workspace" })
export type Workspace = typeof Workspace.Type

export const User = Schema.Struct({
  id: UserId,
  name: Schema.String,
  workspaceId: WorkspaceId,
  isAdmin: Schema.Boolean,
  createdAt: Schema.String,
  updatedAt: Schema.String
}).annotate({ identifier: "User" })
export type User = typeof User.Type

/** A User together with the Workspace they belong to (login dropdown, "me"). */
export const UserWithWorkspace = Schema.Struct({
  user: User,
  workspace: Workspace
}).annotate({ identifier: "UserWithWorkspace" })
export type UserWithWorkspace = typeof UserWithWorkspace.Type

// ---- errors (the HTTP status lives on the error class) ----

export class Unauthorized extends Schema.TaggedError<Unauthorized>()(
  "Unauthorized",
  { message: Schema.String },
  { httpApiStatus: 401 }
) {}

export class Forbidden extends Schema.TaggedError<Forbidden>()(
  "Forbidden",
  { message: Schema.String },
  { httpApiStatus: 403 }
) {}

/** Not found, or in another Workspace: the two look the same on purpose. */
export class NotFound extends Schema.TaggedError<NotFound>()(
  "NotFound",
  { entity: Schema.String, id: Schema.String },
  { httpApiStatus: 404 }
) {}

/** A change could not be saved; nothing was changed. */
export class StorageWriteFailed extends Schema.TaggedError<StorageWriteFailed>()(
  "StorageWriteFailed",
  { message: Schema.String },
  { httpApiStatus: 500 }
) {}

// ---- Sales ----

export const CompanyId = Schema.String.pipe(Schema.brand("CompanyId"))
export type CompanyId = typeof CompanyId.Type

/** The editable Company fields, shared by the stored Company and its payload. */
const companyFields = {
  /** Required; must contain a non-space character. */
  name: Schema.NonEmptyString.check(Schema.isPattern(/\S/)),
  website: Schema.optionalKey(Schema.String),
  /** Free text. */
  industry: Schema.optionalKey(Schema.String),
  phone: Schema.optionalKey(Schema.String),
  city: Schema.optionalKey(Schema.String),
  country: Schema.optionalKey(Schema.String)
}

/** Create payload, and the update payload (a full replacement: an omitted field is cleared). */
export const CompanyInput = Schema.Struct(companyFields).annotate({ identifier: "CompanyInput" })
export type CompanyInput = typeof CompanyInput.Type

export const Company = Schema.Struct({
  id: CompanyId,
  workspaceId: WorkspaceId,
  ...companyFields,
  /** The Creator. */
  createdBy: UserId,
  createdAt: Schema.String,
  updatedAt: Schema.String
}).annotate({ identifier: "Company" })
export type Company = typeof Company.Type

/**
 * The records that keep a Company from being deleted, counted.
 * Each kind of dependant adds a field here .
 */
const companyDependantsFields = {
  contacts: Schema.Int,
  opportunities: Schema.Int
}
export const CompanyDependants = Schema.Struct(companyDependantsFields)
export type CompanyDependants = typeof CompanyDependants.Type

/** A Company can't be deleted while anything depends on it; carries the counts. */
export class CompanyHasDependants extends Schema.TaggedError<CompanyHasDependants>()(
  "CompanyHasDependants",
  companyDependantsFields,
  { httpApiStatus: 409 }
) {}

export const ContactId = Schema.String.pipe(Schema.brand("ContactId"))
export type ContactId = typeof ContactId.Type

/** The editable Contact fields, shared by the stored Contact and its payload. */
const contactFields = {
  firstName: Schema.optionalKey(Schema.String),
  /** Required; must contain a non-space character. */
  lastName: Schema.NonEmptyString.check(Schema.isPattern(/\S/)),
  email: Schema.optionalKey(Schema.String),
  phone: Schema.optionalKey(Schema.String),
  jobTitle: Schema.optionalKey(Schema.String),
  /** The one Company the Contact works at; must be in the same Workspace. */
  companyId: CompanyId
}

/** Create payload, and the update payload (a full replacement: an omitted field is cleared). */
export const ContactInput = Schema.Struct(contactFields).annotate({ identifier: "ContactInput" })
export type ContactInput = typeof ContactInput.Type

export const Contact = Schema.Struct({
  id: ContactId,
  workspaceId: WorkspaceId,
  ...contactFields,
  /** The Creator. */
  createdBy: UserId,
  createdAt: Schema.String,
  updatedAt: Schema.String
}).annotate({ identifier: "Contact" })
export type Contact = typeof Contact.Type

// ---- Pipeline ----

export const StageId = Schema.String.pipe(Schema.brand("StageId"))
export type StageId = typeof StageId.Type

/** "open", or which of the three permanent Closed Stages this is. */
export const StageKind = Schema.Literals(["open", "won", "lost", "cancelled"])
export type StageKind = typeof StageKind.Type

/** Win Probability, a whole percentage from 0 to 100. */
export const WinProbability = Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 100 }))

export const Stage = Schema.Struct({
  id: StageId,
  workspaceId: WorkspaceId,
  name: Schema.String,
  /** Sort key within the Pipeline; Closed Stages always sort after Open Stages. */
  position: Schema.Int,
  winProbability: WinProbability,
  kind: StageKind,
  createdAt: Schema.String,
  updatedAt: Schema.String
}).annotate({ identifier: "Stage" })
export type Stage = typeof Stage.Type

// ---- Opportunities ----

export const OpportunityId = Schema.String.pipe(Schema.brand("OpportunityId"))
export type OpportunityId = typeof OpportunityId.Type

/** A calendar date without time zone, `YYYY-MM-DD`. */
export const CalendarDate = Schema.String.check(Schema.isPattern(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/))
export type CalendarDate = typeof CalendarDate.Type

/** Integer minor units (e.g. cents) of the Workspace's currency. */
export const Amount = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0))

/** The editable Opportunity fields. The Stage is chosen at creation; Stage changes are their own operation. */
const opportunityFields = {
  /** Required; must contain a non-space character. */
  name: Schema.NonEmptyString.check(Schema.isPattern(/\S/)),
  amount: Amount,
  expectedCloseDate: CalendarDate,
  /** The Owner: any User in the Workspace. */
  ownerId: UserId,
  /** Required: it can be changed to another Company in the Workspace, never cleared. */
  companyId: CompanyId
}

/** Update payload: a full replacement of the editable fields. */
export const OpportunityInput = Schema.Struct(opportunityFields).annotate({ identifier: "OpportunityInput" })
export type OpportunityInput = typeof OpportunityInput.Type

/**
 * Create payload: the Owner defaults to the creating User. The Stage may be a
 * Closed Stage (backfilling an Opportunity that already closed); its Closed Date then
 * defaults to today. A Closed Date sent with an Open Stage is ignored.
 */
export const NewOpportunity = Schema.Struct({
  ...opportunityFields,
  ownerId: Schema.optionalKey(UserId),
  stageId: StageId,
  closedDate: Schema.optionalKey(CalendarDate)
}).annotate({ identifier: "NewOpportunity" })
export type NewOpportunity = typeof NewOpportunity.Type

export const Opportunity = Schema.Struct({
  id: OpportunityId,
  workspaceId: WorkspaceId,
  ...opportunityFields,
  stageId: StageId,
  /** The Closed Date: present only while in a Closed Stage. */
  closedDate: Schema.optionalKey(CalendarDate),
  /** The Creator. */
  createdBy: UserId,
  createdAt: Schema.String,
  updatedAt: Schema.String
}).annotate({ identifier: "Opportunity" })
export type Opportunity = typeof Opportunity.Type
/**
 * Stage change payload. Entering a Closed Stage sets the Closed Date to
 * `closedDate`, or today if none is given; resending the current Closed Stage
 * edits the Closed Date (kept if none is given). An Open Stage clears it, and
 * sending a `closedDate` with one is a 400.
 */
export const StageChange = Schema.Struct({
  stageId: StageId,
  closedDate: Schema.optionalKey(CalendarDate)
}).annotate({ identifier: "StageChange" })
export type StageChange = typeof StageChange.Type

/** A Stage change to an Open Stage can't carry a Closed Date. */
export class ClosedDateWithOpenStage extends Schema.TaggedError<ClosedDateWithOpenStage>()(
  "ClosedDateWithOpenStage",
  { stageId: StageId },
  { httpApiStatus: 400 }
) {}

// ---- Stage History ----

export const StageHistoryEntryId = Schema.String.pipe(Schema.brand("StageHistoryEntryId"))
export type StageHistoryEntryId = typeof StageHistoryEntryId.Type

/**
 * One Stage move of an Opportunity; permanent (no update or delete). Stage
 * names are copied when it is written, so renames don't rewrite the past.
 * The first entry, written on creation, has no from-Stage. Stage ids are kept
 * only while the Stage exists: removing a Stage drops its id from every entry.
 */
export const StageHistoryEntry = Schema.Struct({
  id: StageHistoryEntryId,
  workspaceId: WorkspaceId,
  opportunityId: OpportunityId,
  fromStageId: Schema.optionalKey(StageId),
  fromStageName: Schema.optionalKey(Schema.String),
  toStageId: Schema.optionalKey(StageId),
  toStageName: Schema.String,
  changedAt: Schema.String,
  /** The acting User. */
  changedBy: UserId
}).annotate({ identifier: "StageHistoryEntry" })
export type StageHistoryEntry = typeof StageHistoryEntry.Type

// ---- Contacts on Opportunities ----

export const ContactRoleId = Schema.String.pipe(Schema.brand("ContactRoleId"))
export type ContactRoleId = typeof ContactRoleId.Type

/** One entry of the Workspace-wide Contact Role list. */
export const ContactRole = Schema.Struct({
  id: ContactRoleId,
  workspaceId: WorkspaceId,
  name: Schema.String,
  /** False for an Inactive Contact Role: kept on existing links, never newly assigned. */
  active: Schema.Boolean,
  /** True for Stakeholder only: the Contact Role a newly linked Contact gets. */
  isDefault: Schema.Boolean,
  createdAt: Schema.String,
  updatedAt: Schema.String
}).annotate({ identifier: "ContactRole" })
export type ContactRole = typeof ContactRole.Type

export const OpportunityContactId = Schema.String.pipe(Schema.brand("OpportunityContactId"))
export type OpportunityContactId = typeof OpportunityContactId.Type

/**
 * A Contact linked to an Opportunity, with the Contact Role they play in it.
 * At most one per Contact per Opportunity, so the API addresses a link by that
 * pair. The Contact always works at the Opportunity's Company.
 */
export const OpportunityContact = Schema.Struct({
  id: OpportunityContactId,
  workspaceId: WorkspaceId,
  opportunityId: OpportunityId,
  contactId: ContactId,
  contactRoleId: ContactRoleId,
  createdAt: Schema.String,
  updatedAt: Schema.String
}).annotate({ identifier: "OpportunityContact" })
export type OpportunityContact = typeof OpportunityContact.Type

/** Link payload: the Contact Role defaults to Stakeholder. */
export const LinkContact = Schema.Struct({
  contactId: ContactId,
  contactRoleId: Schema.optionalKey(ContactRoleId)
}).annotate({ identifier: "LinkContact" })
export type LinkContact = typeof LinkContact.Type

/** Payload changing a linked Contact's Contact Role. */
export const SetContactRole = Schema.Struct({ contactRoleId: ContactRoleId }).annotate({ identifier: "SetContactRole" })
export type SetContactRole = typeof SetContactRole.Type

/** Only Contacts of the Opportunity's Company can be linked to it. */
export class ContactNotAtCompany extends Schema.TaggedError<ContactNotAtCompany>()(
  "ContactNotAtCompany",
  { contactId: ContactId, companyId: CompanyId },
  { httpApiStatus: 409 }
) {}

/** A Contact is linked to an Opportunity at most once. */
export class ContactAlreadyLinked extends Schema.TaggedError<ContactAlreadyLinked>()(
  "ContactAlreadyLinked",
  { contactId: ContactId, opportunityId: OpportunityId },
  { httpApiStatus: 409 }
) {}

/** An Inactive Contact Role can't be newly assigned; links that carry it keep it until changed. */
export class ContactRoleInactive extends Schema.TaggedError<ContactRoleInactive>()(
  "ContactRoleInactive",
  { contactRoleId: ContactRoleId },
  { httpApiStatus: 409 }
) {}

// ---- Contact Role configuration (Admin) ----

/** Add and rename payload. */
export const ContactRoleInput = Schema.Struct({
  /** Required, unique within the Workspace across active and Inactive Contact Roles (ignoring case and surrounding spaces). */
  name: Schema.NonEmptyString.check(Schema.isPattern(/\S/))
}).annotate({ identifier: "ContactRoleInput" })
export type ContactRoleInput = typeof ContactRoleInput.Type

/** Deactivate (`false`) or reactivate (`true`) payload. */
export const ContactRoleActivation = Schema.Struct({ active: Schema.Boolean }).annotate({
  identifier: "ContactRoleActivation"
})
export type ContactRoleActivation = typeof ContactRoleActivation.Type

/** Contact Role names are unique within the Workspace, active or not. */
export class ContactRoleNameTaken extends Schema.TaggedError<ContactRoleNameTaken>()(
  "ContactRoleNameTaken",
  { name: Schema.String },
  { httpApiStatus: 409 }
) {}

/** Stakeholder, the default Contact Role, is always active. */
export class StakeholderNotDeactivatable extends Schema.TaggedError<StakeholderNotDeactivatable>()(
  "StakeholderNotDeactivatable",
  { contactRoleId: ContactRoleId },
  { httpApiStatus: 409 }
) {}

// ---- Notes ----

export const NoteId = Schema.String.pipe(Schema.brand("NoteId"))
export type NoteId = typeof NoteId.Type

/** Which kind of record a Note is written on. */
export const NoteParentType = Schema.Literals(["company", "contact", "opportunity"])
export type NoteParentType = typeof NoteParentType.Type

const noteFields = {
  /** Required; must contain a non-space character. */
  text: Schema.NonEmptyString.check(Schema.isPattern(/\S/))
}

/** Create payload. There is no update payload: a Note can never be changed. */
export const NoteInput = Schema.Struct(noteFields).annotate({ identifier: "NoteInput" })
export type NoteInput = typeof NoteInput.Type

/** A permanent piece of text on exactly one Company, Contact or Opportunity. */
export const Note = Schema.Struct({
  id: NoteId,
  workspaceId: WorkspaceId,
  ...noteFields,
  /** The Author: the User who wrote it. */
  authorId: UserId,
  parentType: NoteParentType,
  /** The Company, Contact or Opportunity it is on, in the same Workspace. */
  parentId: Schema.String,
  createdAt: Schema.String
}).annotate({ identifier: "Note" })
export type Note = typeof Note.Type

// ---- Forecast ----

/**
 * One row of the read-only forecast: the Overdue row (`period` "overdue") or a
 * calendar month (`period` `YYYY-MM`). Amounts are minor units.
 */
export const ForecastRow = Schema.Struct({
  /** "overdue", or the calendar month as `YYYY-MM`. */
  period: Schema.String,
  /** Sum of Amount of Won Opportunities with their Closed Date in the month. Absent on the Overdue row. */
  won: Schema.optionalKey(Amount),
  /** Sum of Amount × Win Probability of the row's Opportunities in Open Stages, rounded half up to a minor unit. */
  weightedForecast: Amount,
  /** Unweighted sum of Amount of the same Opportunities. */
  openPipeline: Amount,
  /** Won count ÷ count closed in the month, 0 to 1. Absent when none closed, on Overdue and on future months. */
  winRate: Schema.optionalKey(Schema.Finite)
}).annotate({ identifier: "ForecastRow" })
export type ForecastRow = typeof ForecastRow.Type

// ---- Workspace and Pipeline configuration (Admin only) ----

/** A currency from the fixed list a Workspace may choose. */
export const SupportedCurrency = Schema.Literals(CURRENCIES)

/**
 * Workspace settings payload: a full replacement of name and currency.
 * Changing the currency relabels Amounts; it never converts them.
 */
export const WorkspaceInput = Schema.Struct({
  /** Required; must contain a non-space character. */
  name: Schema.NonEmptyString.check(Schema.isPattern(/\S/)),
  currency: SupportedCurrency
}).annotate({ identifier: "WorkspaceInput" })
export type WorkspaceInput = typeof WorkspaceInput.Type

/**
 * New Open Stage payload (added after the existing Open Stages), and the Stage
 * update payload. A Closed Stage's Win Probability is fixed, so an update may
 * only resend it unchanged.
 */
export const StageInput = Schema.Struct({
  /** Required, unique within the Workspace (ignoring case and surrounding spaces). */
  name: Schema.NonEmptyString.check(Schema.isPattern(/\S/)),
  winProbability: WinProbability
}).annotate({ identifier: "StageInput" })
export type StageInput = typeof StageInput.Type

/** Reorder payload: every Open Stage's id, exactly once, in the new order. */
export const StageOrder = Schema.Struct({
  openStageIds: Schema.Array(StageId)
}).annotate({ identifier: "StageOrder" })
export type StageOrder = typeof StageOrder.Type

/** Another Stage in the Workspace already has this name. */
export class StageNameTaken extends Schema.TaggedError<StageNameTaken>()(
  "StageNameTaken",
  { name: Schema.String },
  { httpApiStatus: 409 }
) {}

/** Won is fixed at 100%, Lost and Cancelled at 0%. */
export class ClosedStageProbabilityFixed extends Schema.TaggedError<ClosedStageProbabilityFixed>()(
  "ClosedStageProbabilityFixed",
  { stageId: StageId, winProbability: WinProbability },
  { httpApiStatus: 409 }
) {}

/** Won, Lost and Cancelled can be renamed but never removed. */
export class ClosedStageNotRemovable extends Schema.TaggedError<ClosedStageNotRemovable>()(
  "ClosedStageNotRemovable",
  { stageId: StageId },
  { httpApiStatus: 409 }
) {}

/** The Pipeline must always keep at least one Open Stage. */
export class LastOpenStage extends Schema.TaggedError<LastOpenStage>()(
  "LastOpenStage",
  { stageId: StageId },
  { httpApiStatus: 409 }
) {}

/** Removing a Stage that holds Opportunities needs another Stage to move them to. */
export class TargetStageRequired extends Schema.TaggedError<TargetStageRequired>()(
  "TargetStageRequired",
  { stageId: StageId, opportunities: Schema.Int },
  { httpApiStatus: 409 }
) {}

/** A reorder must list every Open Stage exactly once, and nothing else. */
export class StageOrderMismatch extends Schema.TaggedError<StageOrderMismatch>()(
  "StageOrderMismatch",
  { openStageIds: Schema.Array(StageId) },
  { httpApiStatus: 409 }
) {}
