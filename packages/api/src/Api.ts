// The HTTP contract: every endpoint declared once against the domain Schemas.
// It drives request validation, the handlers' types and the OpenAPI spec.
import { Unauthorized, User, UserWithWorkspace } from "@crm/domain"
import { Context, Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup, HttpApiMiddleware, HttpApiSecurity, OpenApi } from "effect/http-api"

/** Header carrying the acting User's id (demo login; Supabase Auth later). */
export const ACTING_USER_HEADER = "x-user-id"

/** The User the current request acts as. Provided by the ActingUser middleware. */
export class CurrentUser extends Context.Service<CurrentUser, User>()("crm/CurrentUser") {}

/** Resolves the acting-User header to a seeded User; missing or unknown -> 401. */
export class ActingUser extends HttpApiMiddleware.Service<ActingUser, { provides: CurrentUser; requires: never }>()(
  "crm/ActingUser",
  {
    security: { actingUser: HttpApiSecurity.apiKey({ key: ACTING_USER_HEADER, in: "header" }) },
    error: Unauthorized
  }
) {}

/** Endpoints that need no acting User. */
export class PublicGroup extends HttpApiGroup.make("public").add(
  HttpApiEndpoint.get("listUsers", "/users", { success: Schema.Array(UserWithWorkspace) })
) {}

/** The signed-in User's own session. */
export class SessionGroup extends HttpApiGroup.make("session")
  .add(HttpApiEndpoint.get("me", "/me", { success: UserWithWorkspace }))
  .middleware(ActingUser)
{}

export class Api extends HttpApi.make("crm")
  .add(PublicGroup)
  .add(SessionGroup)
  .prefix("/api")
  .annotateMerge(OpenApi.annotations({ title: "CRM API", version: "0.0.1" }))
{}
