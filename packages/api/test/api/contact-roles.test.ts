import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { TestApi } from "../support/TestApi.ts"

const DEFAULT_ROLES = [
  { name: "Stakeholder", active: true, isDefault: true },
  { name: "Champion", active: true, isDefault: false },
  { name: "Decision Maker", active: true, isDefault: false },
  { name: "Economic Buyer", active: true, isDefault: false },
  { name: "End User", active: true, isDefault: false },
  { name: "Influencer", active: true, isDefault: false },
  { name: "Technical Buyer", active: true, isDefault: false }
]

describe("contact roles", () => {
  for (const [user, workspaceId] of [["u-tom", "ws-harbour"], ["u-anna", "ws-nordlicht"]] as const) {
    it.effect(`lists ${workspaceId}'s default Contact Roles, Stakeholder first and the default`, () =>
      Effect.gen(function*() {
        const api = yield* TestApi.make()
        const res = yield* api.get("/api/contact-roles", { as: user })

        assert.strictEqual(res.status, 200)
        assert.deepStrictEqual(
          res.body.map(({ name, active, isDefault }: any) => ({ name, active, isDefault })),
          DEFAULT_ROLES
        )
        for (const role of res.body) assert.strictEqual(role.workspaceId, workspaceId)
      }))
  }

  it.effect("gives each Workspace its own Contact Roles", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const harbour = (yield* api.get("/api/contact-roles", { as: "u-tom" })).body.map((r: any) => r.id)
      const nordlicht = (yield* api.get("/api/contact-roles", { as: "u-anna" })).body.map((r: any) => r.id)
      for (const id of harbour) assert.notInclude(nordlicht, id)
    }))

  it.effect("rejects listing Contact Roles with 401 without an acting User", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      assert.strictEqual((yield* api.get("/api/contact-roles")).status, 401)
    }))
})
