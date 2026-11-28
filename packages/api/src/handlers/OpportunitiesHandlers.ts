import {
  type CompanyId,
  Forbidden,
  NotFound,
  OpportunityId,
  StageNotOpen,
  type UserId,
  type WorkspaceId
} from "@crm/domain"
import { mayDelete } from "@crm/domain/access"
import { Clock, Effect, Option } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { randomUUID } from "node:crypto"
import { Api, CurrentUser } from "../Api.ts"
import { Repository } from "../repository/Repository.ts"

const nowIso = Effect.map(Clock.currentTimeMillis, (ms) => new Date(ms).toISOString())

const notFound = (id: string) => new NotFound({ entity: "Opportunity", id })

export const OpportunitiesHandlers = HttpApiBuilder.group(
  Api,
  "opportunities",
  Effect.fn(function*(handlers) {
    const repo = yield* Repository

    /** The Company and Owner must both be in the acting User's Workspace; otherwise 404. */
    const requireInWorkspace = (workspaceId: WorkspaceId, refs: { companyId: CompanyId; ownerId: UserId }) =>
      Effect.gen(function*() {
        if (Option.isNone(yield* repo.getCompany(workspaceId, refs.companyId))) {
          return yield* new NotFound({ entity: "Company", id: refs.companyId })
        }
        const users = yield* repo.listUsers(workspaceId)
        if (!users.some((u) => u.id === refs.ownerId)) return yield* new NotFound({ entity: "User", id: refs.ownerId })
      })

    return handlers.handleAll({
      list: () =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          return yield* repo.listOpportunities(user.workspaceId)
        }),

      get: ({ params }) =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          const opportunity = yield* repo.getOpportunity(user.workspaceId, params.id)
          if (Option.isNone(opportunity)) return yield* notFound(params.id)
          return opportunity.value
        }),

      create: ({ payload }) =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          const ownerId = payload.ownerId ?? user.id
          yield* requireInWorkspace(user.workspaceId, { companyId: payload.companyId, ownerId })
          const stage = (yield* repo.listStages(user.workspaceId)).find((s) => s.id === payload.stageId)
          if (stage === undefined) return yield* new NotFound({ entity: "Stage", id: payload.stageId })
          if (stage.kind !== "open") return yield* new StageNotOpen({ stageId: stage.id })

          const now = yield* nowIso
          const opportunity = {
            ...payload,
            ownerId,
            id: OpportunityId.make(`op-${randomUUID()}`),
            workspaceId: user.workspaceId,
            createdBy: user.id,
            createdAt: now,
            updatedAt: now
          }
          yield* repo.insertOpportunity(opportunity)
          return opportunity
        }),

      // Any User in the Workspace may edit any Opportunity, including its Owner and Company.
      update: ({ params, payload }) =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          if (Option.isNone(yield* repo.getOpportunity(user.workspaceId, params.id))) return yield* notFound(params.id)
          yield* requireInWorkspace(user.workspaceId, payload)
          const updated = yield* repo.updateOpportunity(user.workspaceId, params.id, payload, yield* nowIso)
          if (Option.isNone(updated)) return yield* notFound(params.id)
          return updated.value
        }),
      remove: ({ params }) =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          const opportunity = yield* repo.getOpportunity(user.workspaceId, params.id)
          if (Option.isNone(opportunity)) return yield* notFound(params.id)
          if (!mayDelete(user, opportunity.value)) {
            return yield* new Forbidden({ message: "Only the Creator or an Admin may delete this Opportunity" })
          }
          yield* repo.deleteOpportunity(user.workspaceId, params.id)
        })
    })
  })
)
