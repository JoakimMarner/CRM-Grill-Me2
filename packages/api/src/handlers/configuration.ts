// Shared by the Admin-only configuration handlers (Pipeline, Contact Roles).
import { Forbidden } from "@crm/domain"
import { mayConfigure } from "@crm/domain/access"
import { Effect } from "effect"
import { CurrentUser } from "../Api.ts"

/** The acting User, if they may configure the Workspace; otherwise 403 with `message`. */
export const requireAdmin = (message: string) =>
  Effect.gen(function*() {
    const user = yield* CurrentUser
    if (!mayConfigure(user)) return yield* new Forbidden({ message })
    return user
  })

/** Configured names are compared trimmed and ignoring case. */
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/**
 * Fails with `taken(trimmed name)` if any item other than `except` already has
 * this name; names are unique within the Workspace.
 */
export const requireUniqueName = <Id, E>(
  items: ReadonlyArray<{ readonly id: Id; readonly name: string }>,
  name: string,
  taken: (name: string) => E,
  except?: Id
): Effect.Effect<void, E> =>
  items.some((item) => item.id !== except && sameName(item.name, name)) ? Effect.fail(taken(name.trim())) : Effect.void
