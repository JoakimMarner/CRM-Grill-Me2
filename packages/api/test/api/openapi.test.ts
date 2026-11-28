import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { TestApi } from "../support/TestApi.ts"

describe("openapi", () => {
  it.effect("serves the OpenAPI spec, declaring the acting-User header as its security scheme", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const res = yield* api.get("/api/openapi.json")

      assert.strictEqual(res.status, 200)
      assert.include(Object.keys(res.body.paths), "/api/me")
      assert.include(Object.keys(res.body.paths), "/api/users")
      assert.deepStrictEqual(res.body.components.securitySchemes.actingUser, {
        type: "apiKey",
        name: "x-user-id",
        in: "header"
      })
    }))
})
