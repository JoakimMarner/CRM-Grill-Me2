import { type CompanyId, ContactId, Forbidden, NotFound, type WorkspaceId } from "@crm/domain"
import { mayDelete } from "@crm/domain/access"
import { Clock, Effect, Option } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { randomUUID } from "node:crypto"
import { Api, CurrentUser } from "../Api.ts"
import { Repository } from "../repository/Repository.ts"

const nowIso = Effect.map(Clock.currentTimeMillis, (ms) => new Date(ms).toISOString())

const notFound = (id: string) => new NotFound({ entity: "Contact", id })

export const ContactsHandlers = HttpApiBuilder.group(
  Api,
  "contacts",
  Effect.fn(function*(handlers) {
    const repo = yield* Repository

    /** A Contact's Company must exist in the acting User's Workspace; else 404 for the Company. */
    const requireCompany = (workspaceId: WorkspaceId, id: CompanyId) =>
      Effect.gen(function*() {
        const company = yield* repo.getCompany(workspaceId, id)
        if (Option.isNone(company)) return yield* new NotFound({ entity: "Company", id })
      })

    return handlers.handleAll({
      list: () =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          return yield* repo.listContacts(user.workspaceId)
        }),

      listForCompany: ({ params }) =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          yield* requireCompany(user.workspaceId, params.id)
          const contacts = yield* repo.listContacts(user.workspaceId)
          return contacts.filter((c) => c.companyId === params.id)
        }),

      get: ({ params }) =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          const contact = yield* repo.getContact(user.workspaceId, params.id)
          if (Option.isNone(contact)) return yield* notFound(params.id)
          return contact.value
        }),

      create: ({ payload }) =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          yield* requireCompany(user.workspaceId, payload.companyId)
          const now = yield* nowIso
          const contact = {
            ...payload,
            id: ContactId.make(`ct-${randomUUID()}`),
            workspaceId: user.workspaceId,
            createdBy: user.id,
            createdAt: now,
            updatedAt: now
          }
          yield* repo.insertContact(contact)
          return contact
        }),

      // Any User in the Workspace may edit any Contact, including moving it to another Company.
      update: ({ params, payload }) =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          if (Option.isNone(yield* repo.getContact(user.workspaceId, params.id))) return yield* notFound(params.id)
          yield* requireCompany(user.workspaceId, payload.companyId)
          const updated = yield* repo.updateContact(user.workspaceId, params.id, payload, yield* nowIso)
          if (Option.isNone(updated)) return yield* notFound(params.id)
          return updated.value
        }),

      remove: ({ params }) =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          const contact = yield* repo.getContact(user.workspaceId, params.id)
          if (Option.isNone(contact)) return yield* notFound(params.id)
          if (!mayDelete(user, contact.value)) {
            return yield* new Forbidden({ message: "Only the Creator or an Admin may delete this Contact" })
          }
          yield* repo.deleteContact(user.workspaceId, params.id)
        })
    })
  })
)
