import {
  type ContactRole,
  ContactRoleId,
  ContactRoleNameTaken,
  Forbidden,
  NotFound,
  StakeholderNotDeactivatable,
  type User
} from "@crm/domain"
import { mayConfigure } from "@crm/domain/access"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { randomUUID } from "node:crypto"
import { Api, CurrentUser } from "../Api.ts"
import { Repository } from "../repository/Repository.ts"

/** The acting User, if they may configure the Workspace; otherwise 403. */
const requireAdmin = Effect.gen(function*() {
  const user = yield* CurrentUser
  if (!mayConfigure(user)) return yield* new Forbidden({ message: "Only an Admin may configure Contact Roles" })
  return user
})

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** 409 if another Contact Role of the Workspace, active or not, already has this name. */
const requireUniqueName = (roles: ReadonlyArray<ContactRole>, name: string, except?: ContactRoleId) =>
  roles.some((r) => r.id !== except && sameName(r.name, name))
    ? Effect.fail(new ContactRoleNameTaken({ name: name.trim() }))
    : Effect.void

export const ContactRoleSettingsHandlers = HttpApiBuilder.group(
  Api,
  "contactRoleSettings",
  Effect.fn(function*(handlers) {
    const repo = yield* Repository

    /** The Workspace's Contact Role list and the one with this id (404 otherwise). */
    const requireRole = (user: User, id: ContactRoleId) =>
      Effect.gen(function*() {
        const list = yield* repo.listContactRoles(user.workspaceId)
        const role = list.find((r) => r.id === id)
        if (role === undefined) return yield* new NotFound({ entity: "ContactRole", id })
        return { role, list }
      })

    const update = (user: User, id: ContactRoleId, fields: { readonly name?: string; readonly active?: boolean }) =>
      Effect.flatMap(repo.updateContactRole(user.workspaceId, id, fields), (updated) =>
        Effect.orDie(Effect.fromOption(updated)))

    return handlers.handleAll({
      create: ({ payload }) =>
        Effect.gen(function*() {
          const user = yield* requireAdmin
          yield* requireUniqueName(yield* repo.listContactRoles(user.workspaceId), payload.name)
          const role: ContactRole = {
            id: ContactRoleId.make(`cr-${randomUUID()}`),
            workspaceId: user.workspaceId,
            name: payload.name.trim(),
            active: true,
            isDefault: false
          }
          yield* repo.insertContactRole(role)
          return role
        }),

      rename: ({ params, payload }) =>
        Effect.gen(function*() {
          const user = yield* requireAdmin
          const { role, list } = yield* requireRole(user, params.id)
          yield* requireUniqueName(list, payload.name, role.id)
          return yield* update(user, role.id, { name: payload.name.trim() })
        }),

      setActive: ({ params, payload }) =>
        Effect.gen(function*() {
          const user = yield* requireAdmin
          const { role } = yield* requireRole(user, params.id)
          if (role.isDefault && !payload.active) return yield* new StakeholderNotDeactivatable({ contactRoleId: role.id })
          return yield* update(user, role.id, { active: payload.active })
        })
    })
  })
)
