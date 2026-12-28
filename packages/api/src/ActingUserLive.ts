import { Unauthorized, UserId } from "@crm/domain"
import { Effect, Layer, Option, Redacted } from "effect"
import { ActingUser, CurrentUser } from "./Api.ts"
import { Repository } from "./repository/Repository.ts"

/** Resolves the acting-User header; a missing header arrives as "" and is unknown too. */
export const ActingUserLive = Layer.effect(
  ActingUser,
  Effect.gen(function*() {
    const repo = yield* Repository
    return ActingUser.of({
      actingUser: (httpEffect, { credential }) =>
        Effect.gen(function*() {
          const user = yield* repo.findUser(UserId.make(Redacted.value(credential)))
          if (Option.isNone(user)) {
            return yield* new Unauthorized({ message: "Unknown or missing acting User" })
          }
          return yield* Effect.provideService(httpEffect, CurrentUser, user.value)
        })
    })
  })
)
