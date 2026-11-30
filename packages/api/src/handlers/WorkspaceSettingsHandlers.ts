import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "../Api.ts"
import { nowIso } from "../clock.ts"
import { Repository } from "../repository/Repository.ts"
import { requireAdmin } from "./configuration.ts"

export const WorkspaceSettingsHandlers = HttpApiBuilder.group(
  Api,
  "workspaceSettings",
  Effect.fn(function*(handlers) {
    const repo = yield* Repository
    return handlers.handle("update", ({ payload }) =>
      Effect.gen(function*() {
        const user = yield* requireAdmin("Only an Admin may change the Workspace")
        // Amounts are untouched: a new currency only relabels them.
        const updated = yield* repo.updateWorkspace(user.workspaceId, payload, yield* nowIso)
        // Every User belongs to a Workspace, so a miss means corrupt data: a defect.
        return yield* Effect.orDie(Effect.fromOption(updated))
      }))
  })
)
