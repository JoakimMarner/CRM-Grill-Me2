import {
  ClosedStageNotRemovable,
  ClosedStageProbabilityFixed,
  Forbidden,
  LastOpenStage,
  NotFound,
  type Stage,
  StageId,
  StageNameTaken,
  StageOrderMismatch,
  TargetStageRequired,
  type User
} from "@crm/domain"
import { mayConfigure } from "@crm/domain/access"
import { Clock, Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { randomUUID } from "node:crypto"
import { Api, CurrentUser } from "../Api.ts"
import { Repository } from "../repository/Repository.ts"

/** The acting User, if they may configure the Workspace; otherwise 403. */
const requireAdmin = Effect.gen(function*() {
  const user = yield* CurrentUser
  if (!mayConfigure(user)) return yield* new Forbidden({ message: "Only an Admin may configure the Pipeline" })
  return user
})

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** 409 if another Stage of the Pipeline already has this name. */
const requireUniqueName = (pipeline: ReadonlyArray<Stage>, name: string, except?: StageId) =>
  pipeline.some((s) => s.id !== except && sameName(s.name, name))
    ? Effect.fail(new StageNameTaken({ name: name.trim() }))
    : Effect.void

const stageNotFound = (id: string) => new NotFound({ entity: "Stage", id })

export const PipelineSettingsHandlers = HttpApiBuilder.group(
  Api,
  "pipelineSettings",
  Effect.fn(function*(handlers) {
    const repo = yield* Repository
    const pipeline = (user: User) => repo.listStages(user.workspaceId)

    return handlers.handleAll({
      create: ({ payload }) =>
        Effect.gen(function*() {
          const user = yield* requireAdmin
          yield* requireUniqueName(yield* pipeline(user), payload.name)
          return yield* repo.addOpenStage(user.workspaceId, {
            id: StageId.make(`st-${randomUUID()}`),
            name: payload.name.trim(),
            winProbability: payload.winProbability
          })
        }),

      update: ({ params, payload }) =>
        Effect.gen(function*() {
          const user = yield* requireAdmin
          const stages = yield* pipeline(user)
          const stage = stages.find((s) => s.id === params.id)
          if (stage === undefined) return yield* stageNotFound(params.id)
          if (stage.kind !== "open" && payload.winProbability !== stage.winProbability) {
            return yield* new ClosedStageProbabilityFixed({ stageId: stage.id, winProbability: stage.winProbability })
          }
          yield* requireUniqueName(stages, payload.name, stage.id)
          const updated = yield* repo.updateStage(user.workspaceId, stage.id, {
            name: payload.name.trim(),
            winProbability: payload.winProbability
          })
          return yield* Effect.orDie(Effect.fromOption(updated))
        }),

      reorder: ({ payload }) =>
        Effect.gen(function*() {
          const user = yield* requireAdmin
          const openIds = (yield* pipeline(user)).filter((s) => s.kind === "open").map((s) => s.id)
          const given = payload.openStageIds
          if (given.length !== openIds.length || new Set(given).size !== given.length || !given.every((id) => openIds.includes(id))) {
            return yield* new StageOrderMismatch({ openStageIds: openIds })
          }
          return yield* repo.reorderOpenStages(user.workspaceId, given)
        }),

      remove: ({ params, query }) =>
        Effect.gen(function*() {
          const user = yield* requireAdmin
          const stages = yield* pipeline(user)
          const stage = stages.find((s) => s.id === params.id)
          if (stage === undefined) return yield* stageNotFound(params.id)
          if (stage.kind !== "open") return yield* new ClosedStageNotRemovable({ stageId: stage.id })
          if (stages.filter((s) => s.kind === "open").length === 1) return yield* new LastOpenStage({ stageId: stage.id })

          const held = (yield* repo.listOpportunities(user.workspaceId)).filter((o) => o.stageId === stage.id).length
          if (query.targetStageId === stage.id) {
            return yield* new TargetStageRequired({ stageId: stage.id, opportunities: held })
          }
          if (query.targetStageId !== undefined && !stages.some((s) => s.id === query.targetStageId)) {
            return yield* stageNotFound(query.targetStageId)
          }
          if (held > 0 && query.targetStageId === undefined) {
            return yield* new TargetStageRequired({ stageId: stage.id, opportunities: held })
          }

          const changedAt = new Date(yield* Clock.currentTimeMillis).toISOString()
          yield* repo.removeStage(
            user.workspaceId,
            stage.id,
            query.targetStageId === undefined ? undefined : {
              toStageId: query.targetStageId,
              closedDate: changedAt.slice(0, 10),
              changedBy: user.id,
              changedAt
            }
          )
        })
    })
  })
)
