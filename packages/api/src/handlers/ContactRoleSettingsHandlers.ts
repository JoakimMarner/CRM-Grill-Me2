import {
  type ContactRole,
  ContactRoleId,
  ContactRoleNameTaken,
  NotFound,
  StakeholderNotDeactivatable,
  type User
} from "@crm/domain"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { randomUUID } from "node:crypto"
import { Api } from "../Api.ts"
import { nowIso } from "../clock.ts"
import { Repository } from "../repository/Repository.ts"
import * as Configuration from "./configuration.ts"

const requireAdmin = Configuration.requireAdmin("Only an Admin may configure Contact Roles")

/** 409 if another Contact Role of the Workspace, active or not, already has this name. */
const requireUniqueName = (contactRoles: ReadonlyArray<ContactRole>, name: string, except?: ContactRoleId) =>
  Configuration.requireUniqueName(contactRoles, name, (taken) => new ContactRoleNameTaken({ name: taken }), except)

export const ContactRoleSettingsHandlers = HttpApiBuilder.group(
  Api,
  "contactRoleSettings",
  Effect.fn(function*(handlers) {
    const repo = yield* Repository

    /** The Workspace's Contact Roles and the one with this id (404 otherwise). */
    const requireContactRole = (user: User, id: ContactRoleId) =>
      Effect.gen(function*() {
        const contactRoles = yield* repo.listContactRoles(user.workspaceId)
        const contactRole = contactRoles.find((r) => r.id === id)
        if (contactRole === undefined) return yield* new NotFound({ entity: "ContactRole", id })
        return { contactRole, contactRoles }
      })

    const update = (user: User, id: ContactRoleId, fields: { readonly name?: string; readonly active?: boolean }) =>
      Effect.gen(function*() {
        const updated = yield* repo.updateContactRole(user.workspaceId, id, fields, yield* nowIso)
        return yield* Effect.orDie(Effect.fromOption(updated))
      })

    return handlers.handleAll({
      create: ({ payload }) =>
        Effect.gen(function*() {
          const user = yield* requireAdmin
          yield* requireUniqueName(yield* repo.listContactRoles(user.workspaceId), payload.name)
          const now = yield* nowIso
          const contactRole: ContactRole = {
            id: ContactRoleId.make(`cr-${randomUUID()}`),
            workspaceId: user.workspaceId,
            name: payload.name.trim(),
            active: true,
            isDefault: false,
            createdAt: now,
            updatedAt: now
          }
          yield* repo.insertContactRole(contactRole)
          return contactRole
        }),

      rename: ({ params, payload }) =>
        Effect.gen(function*() {
          const user = yield* requireAdmin
          const { contactRole, contactRoles } = yield* requireContactRole(user, params.id)
          yield* requireUniqueName(contactRoles, payload.name, contactRole.id)
          return yield* update(user, contactRole.id, { name: payload.name.trim() })
        }),

      setActive: ({ params, payload }) =>
        Effect.gen(function*() {
          const user = yield* requireAdmin
          const { contactRole } = yield* requireContactRole(user, params.id)
          if (contactRole.isDefault && !payload.active) {
            return yield* new StakeholderNotDeactivatable({ contactRoleId: contactRole.id })
          }
          return yield* update(user, contactRole.id, { active: payload.active })
        })
    })
  })
)
