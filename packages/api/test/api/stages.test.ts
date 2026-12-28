import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { TestApi } from "../support/TestApi.ts"

const DEFAULT_PIPELINE = [
  { name: "Qualify", winProbability: 10, kind: "open" },
  { name: "Discover", winProbability: 20, kind: "open" },
  { name: "Demo / Present", winProbability: 40, kind: "open" },
  { name: "Propose", winProbability: 60, kind: "open" },
  { name: "Negotiate", winProbability: 90, kind: "open" },
  { name: "Won", winProbability: 100, kind: "won" },
  { name: "Lost", winProbability: 0, kind: "lost" },
  { name: "Cancelled", winProbability: 0, kind: "cancelled" }
]

describe("stages", () => {
  for (const [user, workspaceId] of [["u-tom", "ws-harbour"], ["u-anna", "ws-nordlicht"]] as const) {
    it.effect(`lists ${workspaceId}'s default Pipeline in order, Open Stages first`, () =>
      Effect.gen(function*() {
        const api = yield* TestApi.make()
        const res = yield* api.get("/api/stages", { as: user })

        assert.strictEqual(res.status, 200)
        assert.deepStrictEqual(
          res.body.map(({ name, winProbability, kind }: any) => ({ name, winProbability, kind })),
          DEFAULT_PIPELINE
        )
        for (const stage of res.body) assert.strictEqual(stage.workspaceId, workspaceId)
        const positions = res.body.map((s: any) => s.position)
        assert.deepStrictEqual(positions, [...positions].sort((a: number, b: number) => a - b))
      }))
  }

  it.effect("gives each Workspace its own Stages", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const harbour = (yield* api.get("/api/stages", { as: "u-tom" })).body.map((s: any) => s.id)
      const nordlicht = (yield* api.get("/api/stages", { as: "u-anna" })).body.map((s: any) => s.id)
      for (const id of harbour) assert.notInclude(nordlicht, id)
    }))

  it.effect("rejects listing Stages with 401 without an acting User", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      assert.strictEqual((yield* api.get("/api/stages")).status, 401)
    }))
})
