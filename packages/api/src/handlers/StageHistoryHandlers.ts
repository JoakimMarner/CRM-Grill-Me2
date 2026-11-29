import { NotFound } from "@crm/domain"
import { Effect, Option } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api, CurrentUser } from "../Api.ts"
import { Repository } from "../repository/Repository.ts"

export const StageHistoryHandlers = HttpApiBuilder.group(
  Api,
  "stageHistory",
  Effect.fn(function*(handlers) {
    const repo = yield* Repository
    return handlers.handle("listForOpportunity", ({ params }) =>
      Effect.gen(function*() {
        const user = yield* CurrentUser
        if (Option.isNone(yield* repo.getOpportunity(user.workspaceId, params.id))) {
          return yield* new NotFound({ entity: "Opportunity", id: params.id })
        }
        return yield* repo.listStageHistory(user.workspaceId, params.id)
      }))
  })
)
