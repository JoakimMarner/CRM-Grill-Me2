import {
  CompanyId,
  ContactId,
  NoteId,
  type NoteInput,
  type NoteParentType,
  NotFound,
  OpportunityId,
  type User
} from "@crm/domain"
import { Clock, Effect, Option } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { randomUUID } from "node:crypto"
import { Api, CurrentUser } from "../Api.ts"
import { Repository } from "../repository/Repository.ts"

const nowIso = Effect.map(Clock.currentTimeMillis, (ms) => new Date(ms).toISOString())

export const NotesHandlers = HttpApiBuilder.group(
  Api,
  "notes",
  Effect.fn(function*(handlers) {
    const repo = yield* Repository

    /** The parent record must be in the acting User's Workspace; else 404 for that record. */
    const requireParent = (user: User, parentType: NoteParentType, id: string) =>
      Effect.gen(function*() {
        const ws = user.workspaceId
        const exists = parentType === "company"
          ? Option.isSome(yield* repo.getCompany(ws, CompanyId.make(id)))
          : parentType === "contact"
          ? Option.isSome(yield* repo.getContact(ws, ContactId.make(id)))
          : Option.isSome(yield* repo.getOpportunity(ws, OpportunityId.make(id)))
        if (!exists) return yield* new NotFound({ entity: ENTITY[parentType], id })
      })

    const list = (parentType: NoteParentType, id: string) =>
      Effect.gen(function*() {
        const user = yield* CurrentUser
        yield* requireParent(user, parentType, id)
        return yield* repo.listNotes(user.workspaceId, parentType, id)
      })

    const create = (parentType: NoteParentType, id: string, payload: NoteInput) =>
      Effect.gen(function*() {
        const user = yield* CurrentUser
        yield* requireParent(user, parentType, id)
        const note = {
          id: NoteId.make(`nt-${randomUUID()}`),
          workspaceId: user.workspaceId,
          text: payload.text,
          authorId: user.id,
          parentType,
          parentId: id,
          createdAt: yield* nowIso
        }
        yield* repo.insertNote(note)
        return note
      })

    return handlers.handleAll({
      listForCompany: ({ params }) => list("company", params.id),
      createForCompany: ({ params, payload }) => create("company", params.id, payload),
      listForContact: ({ params }) => list("contact", params.id),
      createForContact: ({ params, payload }) => create("contact", params.id, payload),
      listForOpportunity: ({ params }) => list("opportunity", params.id),
      createForOpportunity: ({ params, payload }) => create("opportunity", params.id, payload)
    })
  })
)

const ENTITY: Record<NoteParentType, string> = {
  company: "Company",
  contact: "Contact",
  opportunity: "Opportunity"
}
