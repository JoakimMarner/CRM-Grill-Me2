import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api, CurrentUser } from "../Api.ts"
import { Repository } from "../repository/Repository.ts"

export const SessionHandlers = HttpApiBuilder.group(
  Api,
  "session",
  Effect.fn(function*(handlers) {
    const repo = yield* Repository
    return handlers.handle("me", () =>
      Effect.gen(function*() {
        const user = yield* CurrentUser
        // Every User belongs to a Workspace, so a miss means corrupt data: a defect, not a 404.
        const workspace = yield* repo.getWorkspace(user.workspaceId).pipe(Effect.flatMap(Effect.fromOption))
        return { user, workspace }
      }).pipe(Effect.orDie))
  })
)
