import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api, CurrentUser } from "../Api.ts"
import { Repository } from "../repository/Repository.ts"

export const StagesHandlers = HttpApiBuilder.group(
  Api,
  "stages",
  Effect.fn(function*(handlers) {
    const repo = yield* Repository
    return handlers.handle("list", () =>
      Effect.gen(function*() {
        const user = yield* CurrentUser
        return yield* repo.listStages(user.workspaceId)
      }))
  })
)
