// Shared domain: Effect Schemas for every entity and API payload.
// The API uses these at runtime; the web app only `import type`s from here,
// so no Effect code reaches its bundle. Terms follow GLOSSARY.md.
import { Schema } from "effect"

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
  currency: CurrencyCode
}).annotate({ identifier: "Workspace" })
export type Workspace = typeof Workspace.Type

export const User = Schema.Struct({
  id: UserId,
  name: Schema.String,
  workspaceId: WorkspaceId,
  isAdmin: Schema.Boolean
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
 * Each kind of dependant adds a field here (Opportunities come in ticket 04).
 */
const companyDependantsFields = {
  contacts: Schema.Int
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
