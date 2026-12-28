import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { TestApi } from "../support/TestApi.ts"

describe("sign-in", () => {
  it.effect("lists every seeded User with their Workspace, without an acting User", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const res = yield* api.get("/api/users")

      assert.strictEqual(res.status, 200)
      assert.deepStrictEqual(
        res.body.map((u: any) => `${u.user.name} @ ${u.workspace.name}`),
        [
          "Anna Berg @ Nordlicht GmbH",
          "Lukas Weber @ Nordlicht GmbH",
          "Mia Schmidt @ Nordlicht GmbH",
          "Oliver Hughes @ Harbour & Pine Ltd",
          "Grace Patel @ Harbour & Pine Ltd",
          "Tom Reid @ Harbour & Pine Ltd"
        ]
      )
    }))

  it.effect("'me' returns an Admin and their Workspace's name and currency", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const res = yield* api.get("/api/me", { as: "u-anna" })

      assert.strictEqual(res.status, 200)
      assert.deepStrictEqual(Object.keys(res.body), ["user", "workspace"])
      assert.include(res.body.user, { id: "u-anna", name: "Anna Berg", workspaceId: "ws-nordlicht", isAdmin: true })
      assert.include(res.body.workspace, { id: "ws-nordlicht", name: "Nordlicht GmbH", currency: "EUR" })
      for (const record of [res.body.user, res.body.workspace]) {
        assert.isString(record.createdAt)
        assert.strictEqual(record.updatedAt, record.createdAt)
      }
    }))

  it.effect("'me' returns an ordinary User in another Workspace", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const res = yield* api.get("/api/me", { as: "u-tom" })

      assert.strictEqual(res.status, 200)
      assert.deepStrictEqual(Object.keys(res.body), ["user", "workspace"])
      assert.include(res.body.user, { id: "u-tom", name: "Tom Reid", workspaceId: "ws-harbour", isAdmin: false })
      assert.include(res.body.workspace, { id: "ws-harbour", name: "Harbour & Pine Ltd", currency: "GBP" })
      for (const record of [res.body.user, res.body.workspace]) {
        assert.isString(record.createdAt)
        assert.strictEqual(record.updatedAt, record.createdAt)
      }
    }))

  it.effect("rejects 'me' with 401 when no acting User is given", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const res = yield* api.get("/api/me")

      assert.strictEqual(res.status, 401)
      assert.strictEqual(res.body._tag, "Unauthorized")
    }))

  it.effect("rejects 'me' with 401 when the acting User is unknown", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const res = yield* api.get("/api/me", { as: "u-nobody" })

      assert.strictEqual(res.status, 401)
      assert.strictEqual(res.body._tag, "Unauthorized")
    }))
})
