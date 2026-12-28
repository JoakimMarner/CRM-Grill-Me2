import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "../Api.ts"
import { Repository } from "../repository/Repository.ts"

export const PublicHandlers = HttpApiBuilder.group(
  Api,
  "public",
  Effect.fn(function*(handlers) {
    const repo = yield* Repository
    return handlers.handle("listUsers", () => repo.listUsersWithWorkspace)
  })
)
