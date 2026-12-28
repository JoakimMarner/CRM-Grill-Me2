import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api, CurrentUser } from "../Api.ts"
import { Repository } from "../repository/Repository.ts"

export const ContactRolesHandlers = HttpApiBuilder.group(
  Api,
  "contactRoles",
  Effect.fn(function*(handlers) {
    const repo = yield* Repository
    return handlers.handle("list", () =>
      Effect.gen(function*() {
        const user = yield* CurrentUser
        return yield* repo.listContactRoles(user.workspaceId)
      }))
  })
)
