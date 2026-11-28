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
