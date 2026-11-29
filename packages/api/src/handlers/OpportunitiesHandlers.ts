import {
  ClosedDateWithOpenStage,
  type CompanyId,
  Forbidden,
  NotFound,
  type Opportunity,
  OpportunityId,
  type Stage,
  type StageHistoryEntry,
  StageHistoryEntryId,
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

/** The calendar date of an ISO timestamp from the Clock. */
const today = (iso: string) => iso.slice(0, 10)

/** A Stage History entry, copying the Stage names as they are now. `from` is absent on creation. */
const historyEntry = (
  opportunity: Opportunity,
  from: Stage | undefined,
  to: Stage,
  changedBy: UserId,
  changedAt: string
): StageHistoryEntry => ({
  id: StageHistoryEntryId.make(`sh-${randomUUID()}`),
  workspaceId: opportunity.workspaceId,
  opportunityId: opportunity.id,
  ...(from === undefined ? {} : { fromStageId: from.id, fromStageName: from.name }),
  toStageId: to.id,
  toStageName: to.name,
  changedAt,
  changedBy
})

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

          const now = yield* nowIso
          const { closedDate, ...fields } = payload
          const opportunity: Opportunity = {
            ...fields,
            ...(stage.kind === "open" ? {} : { closedDate: closedDate ?? today(now) }),
            ownerId,
            id: OpportunityId.make(`op-${randomUUID()}`),
            workspaceId: user.workspaceId,
            createdBy: user.id,
            createdAt: now,
            updatedAt: now
          }
          yield* repo.insertOpportunity(opportunity)
          yield* repo.insertStageHistoryEntry(historyEntry(opportunity, undefined, stage, user.id, now))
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
        }),

      // Any User may move any Opportunity to any Stage, Open or Closed.
      changeStage: ({ params, payload }) =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          const current = yield* repo.getOpportunity(user.workspaceId, params.id)
          if (Option.isNone(current)) return yield* notFound(params.id)
          const stages = yield* repo.listStages(user.workspaceId)
          const stage = stages.find((s) => s.id === payload.stageId)
          if (stage === undefined) return yield* new NotFound({ entity: "Stage", id: payload.stageId })
          if (stage.kind === "open" && payload.closedDate !== undefined) {
            return yield* new ClosedDateWithOpenStage({ stageId: stage.id })
          }

          const now = yield* nowIso
          const from = stages.find((s) => s.id === current.value.stageId)
          const stays = stage.id === current.value.stageId
          const closedDate = stage.kind === "open"
            ? undefined
            : payload.closedDate ?? (stays ? current.value.closedDate : undefined) ?? today(now)
          const updated = yield* repo.setOpportunityStage(
            user.workspaceId,
            params.id,
            { stageId: stage.id, ...(closedDate === undefined ? {} : { closedDate }) },
            now
          )
          if (Option.isNone(updated)) return yield* notFound(params.id)
          // Editing only the Closed Date is not a Stage change.
          if (!stays) yield* repo.insertStageHistoryEntry(historyEntry(updated.value, from, stage, user.id, now))
          return updated.value
        })
    })
  })
)
