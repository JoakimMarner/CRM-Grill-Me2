import {
  ContactAlreadyLinked,
  ContactNotAtCompany,
  type ContactRoleId,
  ContactRoleInactive,
  NotFound,
  type OpportunityId,
  type WorkspaceId
} from "@crm/domain"
import { Effect, Option } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api, CurrentUser } from "../Api.ts"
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

    /**
     * The Contact Role to assign: the given one of the Workspace (404 if unknown,
     * 409 if inactive), or the default (Stakeholder, always active).
     */
    const requireRole = (workspaceId: WorkspaceId, id: ContactRoleId | undefined) =>
      Effect.gen(function*() {
        const roles = yield* repo.listContactRoles(workspaceId)
        const role = id === undefined ? roles.find((r) => r.isDefault) : roles.find((r) => r.id === id)
        if (role === undefined) return yield* new NotFound({ entity: "ContactRole", id: id ?? "default" })
        if (!role.active) return yield* new ContactRoleInactive({ contactRoleId: role.id })
        return role
      })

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
          const role = yield* requireRole(user.workspaceId, payload.contactRoleId)
          if (contact.value.companyId !== opportunity.companyId) {
            return yield* new ContactNotAtCompany({ contactId: contact.value.id, companyId: opportunity.companyId })
          }
          const existing = yield* linksOn(user.workspaceId, opportunity.id)
          if (existing.some((l) => l.contactId === contact.value.id)) {
            return yield* new ContactAlreadyLinked({ contactId: contact.value.id, opportunityId: opportunity.id })
          }
          const link = {
            workspaceId: user.workspaceId,
            opportunityId: opportunity.id,
            contactId: contact.value.id,
            contactRoleId: role.id
          }
          yield* repo.insertOpportunityContact(link)
          return link
        }),

      setRole: ({ params, payload }) =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          yield* requireOpportunity(user.workspaceId, params.id)
          const role = yield* requireRole(user.workspaceId, payload.contactRoleId)
          const updated = yield* repo.updateOpportunityContactRole(user.workspaceId, params.id, params.contactId, role.id)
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
