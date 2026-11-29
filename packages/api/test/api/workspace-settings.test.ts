import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { TestApi } from "../support/TestApi.ts"

// Seeded Harbour & Pine Ltd (GBP): Oliver is its Admin, Tom an ordinary User.
const saveWorkspace = (api: TestApi, as: string, body: unknown) => api.request("PUT", "/api/workspace", { as, body })

describe("Workspace settings", () => {
  it.effect("lets an Admin rename the Workspace and change its currency", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const before = (yield* api.get("/api/me", { as: "u-tom" })).body.workspace
      const res = yield* saveWorkspace(api, "u-oliver", { name: "Harbour & Pine Group", currency: "EUR" })

      assert.strictEqual(res.status, 200)
      assert.deepStrictEqual(res.body, {
        id: "ws-harbour",
        name: "Harbour & Pine Group",
        currency: "EUR",
        createdAt: before.createdAt,
        updatedAt: "2026-03-15T12:00:00.000Z"
      })
      assert.isBelow(Date.parse(before.createdAt), Date.parse(res.body.updatedAt))
      const me = yield* api.get("/api/me", { as: "u-tom" })
      assert.deepStrictEqual(me.body.workspace, res.body)
    }))

  it.effect("relabels Amounts without converting them when the currency changes", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const before = (yield* api.get("/api/opportunities", { as: "u-tom" })).body
      yield* saveWorkspace(api, "u-oliver", { name: "Harbour & Pine Ltd", currency: "USD" })
      const after = (yield* api.get("/api/opportunities", { as: "u-tom" })).body
      assert.deepStrictEqual(
        after.map((o: any) => [o.id, o.amount]),
        before.map((o: any) => [o.id, o.amount])
      )
    }))

  it.effect("refuses an ordinary User with 403 and changes nothing", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const before = (yield* api.get("/api/me", { as: "u-tom" })).body.workspace
      const res = yield* saveWorkspace(api, "u-tom", { name: "Tom's Workspace", currency: "EUR" })
      assert.strictEqual(res.status, 403)
      assert.strictEqual(res.body._tag, "Forbidden")
      const me = yield* api.get("/api/me", { as: "u-tom" })
      assert.deepStrictEqual(me.body.workspace, before)
      assert.include(before, { id: "ws-harbour", name: "Harbour & Pine Ltd", currency: "GBP" })
    }))

  it.effect("changes only the Admin's own Workspace", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      yield* saveWorkspace(api, "u-anna", { name: "Nordlicht AG", currency: "CHF" })
      const harbour = yield* api.get("/api/me", { as: "u-oliver" })
      assert.strictEqual(harbour.body.workspace.name, "Harbour & Pine Ltd")
    }))

  for (
    const [what, body] of [
      ["a currency outside the fixed list", { name: "Harbour", currency: "XYZ" }],
      ["a lower-case currency", { name: "Harbour", currency: "eur" }],
      ["a blank name", { name: "  ", currency: "EUR" }],
      ["a missing currency", { name: "Harbour" }]
    ] as const
  ) {
    it.effect(`rejects ${what} with 400`, () =>
      Effect.gen(function*() {
        const api = yield* TestApi.make()
        assert.strictEqual((yield* saveWorkspace(api, "u-oliver", body)).status, 400)
      }))
  }
})
