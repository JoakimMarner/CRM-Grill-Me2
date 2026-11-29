import { Forbidden } from "@crm/domain"
import { mayConfigure } from "@crm/domain/access"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api, CurrentUser } from "../Api.ts"
import { Repository } from "../repository/Repository.ts"

export const WorkspaceSettingsHandlers = HttpApiBuilder.group(
  Api,
  "workspaceSettings",
  Effect.fn(function*(handlers) {
    const repo = yield* Repository
    return handlers.handle("update", ({ payload }) =>
      Effect.gen(function*() {
        const user = yield* CurrentUser
        if (!mayConfigure(user)) return yield* new Forbidden({ message: "Only an Admin may change the Workspace" })
        // Amounts are untouched: a new currency only relabels them.
        const updated = yield* repo.updateWorkspace(user.workspaceId, payload)
        // Every User belongs to a Workspace, so a miss means corrupt data: a defect.
        return yield* Effect.orDie(Effect.fromOption(updated))
      }))
  })
)
