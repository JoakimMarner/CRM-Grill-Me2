import { NotFound } from "@crm/domain"
import { Clock, Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api, CurrentUser } from "../Api.ts"
import { computeForecast } from "../forecast.ts"
import { Repository } from "../repository/Repository.ts"

/** Today as the Clock's UTC calendar date, like the Closed Date default (ticket 05). */
const today = Effect.map(Clock.currentTimeMillis, (ms) => new Date(ms).toISOString().slice(0, 10))

export const ForecastHandlers = HttpApiBuilder.group(
  Api,
  "forecast",
  Effect.fn(function*(handlers) {
    const repo = yield* Repository
    return handlers.handle("get", ({ query }) =>
      Effect.gen(function*() {
        const user = yield* CurrentUser
        const { ownerId } = query
        if (ownerId !== undefined && !(yield* repo.listUsers(user.workspaceId)).some((u) => u.id === ownerId)) {
          return yield* new NotFound({ entity: "User", id: ownerId })
        }
        return computeForecast({
          opportunities: yield* repo.listOpportunities(user.workspaceId),
          stages: yield* repo.listStages(user.workspaceId),
          today: yield* today,
          ...(ownerId === undefined ? {} : { ownerId })
        })
      }))
  })
)
