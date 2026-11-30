import {
  ContactAlreadyLinked,
  ContactNotAtCompany,
  type ContactRole,
  type ContactRoleId,
  ContactRoleInactive,
  NotFound,
  type OpportunityContact,
  OpportunityContactId,
  type OpportunityId,
  type WorkspaceId
} from "@crm/domain"
import { Effect, Option } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { randomUUID } from "node:crypto"
import { Api, CurrentUser } from "../Api.ts"
import { nowIso } from "../clock.ts"
import { Repository } from "../repository/Repository.ts"

/** No link for this Contact on the (existing) Opportunity. */
const linkNotFound = (contactId: string) => new NotFound({ entity: "OpportunityContact", id: contactId })

export const OpportunityContactsHandlers = HttpApiBuilder.group(
  Api,
  "opportunityContacts",
  Effect.fn(function*(handlers) {
    const repo = yield* Repository

    const requireOpportunity = (workspaceId: WorkspaceId, id: OpportunityId) =>
      Effect.gen(function*() {
        const opportunity = yield* repo.getOpportunity(workspaceId, id)
        if (Option.isNone(opportunity)) return yield* new NotFound({ entity: "Opportunity", id })
        return opportunity.value
      })

    const linksOn = (workspaceId: WorkspaceId, opportunityId: OpportunityId) =>
      Effect.map(repo.listOpportunityContacts(workspaceId), (links) =>
        links.filter((l) => l.opportunityId === opportunityId))

    /** The given Contact Role of the Workspace (404 if unknown), or the default (Stakeholder, always active). */
    const requireContactRole = (workspaceId: WorkspaceId, id: ContactRoleId | undefined) =>
      Effect.gen(function*() {
        const contactRoles = yield* repo.listContactRoles(workspaceId)
        const contactRole = id === undefined
          ? contactRoles.find((r) => r.isDefault)
          : contactRoles.find((r) => r.id === id)
        if (contactRole === undefined) return yield* new NotFound({ entity: "ContactRole", id: id ?? "default" })
        return contactRole
      })

    /** 409 for an Inactive Contact Role: it can't be newly assigned. */
    const requireActive = (contactRole: ContactRole) =>
      contactRole.active ? Effect.void : Effect.fail(new ContactRoleInactive({ contactRoleId: contactRole.id }))

    return handlers.handleAll({
      listForOpportunity: ({ params }) =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          yield* requireOpportunity(user.workspaceId, params.id)
          return yield* linksOn(user.workspaceId, params.id)
        }),

      link: ({ params, payload }) =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          const opportunity = yield* requireOpportunity(user.workspaceId, params.id)
          const contact = yield* repo.getContact(user.workspaceId, payload.contactId)
          if (Option.isNone(contact)) return yield* new NotFound({ entity: "Contact", id: payload.contactId })
          const contactRole = yield* requireContactRole(user.workspaceId, payload.contactRoleId)
          yield* requireActive(contactRole)
          if (contact.value.companyId !== opportunity.companyId) {
            return yield* new ContactNotAtCompany({ contactId: contact.value.id, companyId: opportunity.companyId })
          }
          const existing = yield* linksOn(user.workspaceId, opportunity.id)
          if (existing.some((l) => l.contactId === contact.value.id)) {
            return yield* new ContactAlreadyLinked({ contactId: contact.value.id, opportunityId: opportunity.id })
          }
          const now = yield* nowIso
          const link: OpportunityContact = {
            id: OpportunityContactId.make(`oc-${randomUUID()}`),
            workspaceId: user.workspaceId,
            opportunityId: opportunity.id,
            contactId: contact.value.id,
            contactRoleId: contactRole.id,
            createdAt: now,
            updatedAt: now
          }
          yield* repo.insertOpportunityContact(link)
          return link
        }),

      setRole: ({ params, payload }) =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          yield* requireOpportunity(user.workspaceId, params.id)
          const contactRole = yield* requireContactRole(user.workspaceId, payload.contactRoleId)
          const current = (yield* linksOn(user.workspaceId, params.id)).find((l) => l.contactId === params.contactId)
          if (current === undefined) return yield* linkNotFound(params.contactId)
          // Re-sending the link's own Contact Role changes nothing, even when it is Inactive.
          if (current.contactRoleId === contactRole.id) return current
          yield* requireActive(contactRole)
          const updated = yield* repo.updateOpportunityContactRole(
            user.workspaceId,
            params.id,
            params.contactId,
            contactRole.id,
            yield* nowIso
          )
          if (Option.isNone(updated)) return yield* linkNotFound(params.contactId)
          return updated.value
        }),

      unlink: ({ params }) =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          yield* requireOpportunity(user.workspaceId, params.id)
          const deleted = yield* repo.deleteOpportunityContact(user.workspaceId, params.id, params.contactId)
          if (!deleted) return yield* linkNotFound(params.contactId)
        }),

      listForContact: ({ params }) =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          if (Option.isNone(yield* repo.getContact(user.workspaceId, params.id))) {
            return yield* new NotFound({ entity: "Contact", id: params.id })
          }
          const links = yield* repo.listOpportunityContacts(user.workspaceId)
          return links.filter((l) => l.contactId === params.id)
        })
    })
  })
)
