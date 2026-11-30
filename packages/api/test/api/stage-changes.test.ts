import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { type TestApi, TestApi as Harness } from "../support/TestApi.ts"

// Seeded Harbour records (see seed.ts and defaultPipeline.ts). The clock is fixed at 2026-03-15.
const BRISTOL = "co-hp-bristol-boatworks"
const QUALIFY = "st-ws-harbour-qualify"
const PROPOSE = "st-ws-harbour-propose"
const WON = "st-ws-harbour-won"
const LOST = "st-ws-harbour-lost"
const NORDLICHT_WON = "st-ws-nordlicht-won"
const TODAY = "2026-03-15"
const NOW = "2026-03-15T12:00:00.000Z"

const newOpportunity = (overrides: Record<string, unknown> = {}) => ({
  name: "Fleet refit",
  amount: 1_250_000,
  expectedCloseDate: "2026-05-31",
  stageId: QUALIFY,
  companyId: BRISTOL,
  ...overrides
})

const create = (api: TestApi, as: string, overrides: Record<string, unknown> = {}) =>
  Effect.map(api.request("POST", "/api/opportunities", { as, body: newOpportunity(overrides) }), (res) => {
    assert.strictEqual(res.status, 201, JSON.stringify(res.body))
    return res.body
  })

const changeStage = (api: TestApi, as: string, id: string, body: Record<string, unknown>) =>
  api.request("PUT", `/api/opportunities/${id}/stage`, { as, body })

describe("creating in a Stage", () => {
  it.effect("has no Closed Date in an Open Stage", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom")
      assert.notProperty(created, "closedDate")
    }))

  it.effect("backfills a closed deal: creating in a Closed Stage sets Closed Date to today", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom", { stageId: WON })
      assert.strictEqual(created.stageId, WON)
      assert.strictEqual(created.closedDate, TODAY)
      assert.deepStrictEqual((yield* api.get(`/api/opportunities/${created.id}`, { as: "u-tom" })).body, created)
    }))

  it.effect("backfills a closed deal with the Closed Date supplied", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom", { stageId: LOST, closedDate: "2025-11-03" })
      assert.strictEqual(created.closedDate, "2025-11-03")
    }))

  it.effect("ignores a Closed Date supplied for an Open Stage", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom", { closedDate: "2025-11-03" })
      assert.notProperty(created, "closedDate")
    }))

  it.effect("rejects an invalid Closed Date with 400", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const res = yield* api.request("POST", "/api/opportunities", {
        as: "u-tom",
        body: newOpportunity({ stageId: WON, closedDate: "03/11/2025" })
      })
      assert.strictEqual(res.status, 400)
    }))
})

describe("changing Stage", () => {
  it.effect("lets any User move an Opportunity to another Open Stage", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom")
      const res = yield* changeStage(api, "u-grace", created.id, { stageId: PROPOSE })

      assert.strictEqual(res.status, 200, JSON.stringify(res.body))
      assert.deepStrictEqual(res.body, { ...created, stageId: PROPOSE })
      assert.deepStrictEqual((yield* api.get(`/api/opportunities/${created.id}`, { as: "u-tom" })).body, res.body)
    }))

  it.effect("entering a Closed Stage sets Closed Date to today", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom")
      const res = yield* changeStage(api, "u-tom", created.id, { stageId: WON })
      assert.strictEqual(res.status, 200)
      assert.strictEqual(res.body.stageId, WON)
      assert.strictEqual(res.body.closedDate, TODAY)
    }))

  it.effect("entering a Closed Stage keeps a supplied Closed Date", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom")
      const res = yield* changeStage(api, "u-tom", created.id, { stageId: LOST, closedDate: "2026-03-01" })
      assert.strictEqual(res.body.closedDate, "2026-03-01")
    }))

  it.effect("moving from one Closed Stage to another sets a new Closed Date", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom", { stageId: WON, closedDate: "2026-01-20" })
      const res = yield* changeStage(api, "u-tom", created.id, { stageId: LOST })
      assert.strictEqual(res.body.closedDate, TODAY)
    }))

  it.effect("edits the Closed Date while closed, staying in the same Stage", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom", { stageId: WON })
      const res = yield* changeStage(api, "u-grace", created.id, { stageId: WON, closedDate: "2026-02-28" })
      assert.strictEqual(res.status, 200)
      assert.deepStrictEqual(res.body, { ...created, closedDate: "2026-02-28" })
    }))

  it.effect("keeps the Closed Date when the same Closed Stage is sent without one", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom", { stageId: WON, closedDate: "2026-02-28" })
      const res = yield* changeStage(api, "u-tom", created.id, { stageId: WON })
      assert.strictEqual(res.body.closedDate, "2026-02-28")
    }))

  it.effect("reopening: moving to an Open Stage clears the Closed Date", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom", { stageId: WON })
      const res = yield* changeStage(api, "u-tom", created.id, { stageId: QUALIFY })
      assert.strictEqual(res.status, 200)
      assert.strictEqual(res.body.stageId, QUALIFY)
      assert.notProperty(res.body, "closedDate")
      assert.notProperty((yield* api.get(`/api/opportunities/${created.id}`, { as: "u-tom" })).body, "closedDate")
    }))

  it.effect("rejects a Closed Date sent with an Open Stage with 400, changing nothing", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom", { stageId: WON })
      const res = yield* changeStage(api, "u-tom", created.id, { stageId: QUALIFY, closedDate: "2026-02-28" })
      assert.strictEqual(res.status, 400)
      assert.deepStrictEqual(res.body, { _tag: "ClosedDateWithOpenStage", stageId: QUALIFY })
      assert.deepStrictEqual((yield* api.get(`/api/opportunities/${created.id}`, { as: "u-tom" })).body, created)
    }))

  it.effect("an edit of the other fields keeps the Stage and Closed Date", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom", { stageId: WON, closedDate: "2026-02-28" })
      const { id, workspaceId, stageId, closedDate, createdBy, createdAt, updatedAt, ...input } = created
      const res = yield* api.request("PUT", `/api/opportunities/${id}`, { as: "u-tom", body: { ...input, name: "X" } })
      assert.deepStrictEqual(res.body, { ...created, name: "X" })
    }))

  it.effect("answers 404 for another Workspace's Stage or Opportunity, changing nothing", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom")

      const toStage = yield* changeStage(api, "u-tom", created.id, { stageId: NORDLICHT_WON })
      assert.strictEqual(toStage.status, 404)
      assert.deepStrictEqual(toStage.body, { _tag: "NotFound", entity: "Stage", id: NORDLICHT_WON })

      const fromOutside = yield* changeStage(api, "u-anna", created.id, { stageId: NORDLICHT_WON })
      assert.strictEqual(fromOutside.status, 404)
      assert.deepStrictEqual(fromOutside.body, { _tag: "NotFound", entity: "Opportunity", id: created.id })

      assert.deepStrictEqual((yield* api.get(`/api/opportunities/${created.id}`, { as: "u-tom" })).body, created)
    }))

  it.effect("rejects an invalid Stage change with 400 and without an acting User with 401", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom")
      assert.strictEqual((yield* changeStage(api, "u-tom", created.id, {})).status, 400)
      assert.strictEqual((yield* changeStage(api, "u-tom", created.id, { stageId: WON, closedDate: "x" })).status, 400)
      assert.strictEqual(
        (yield* api.request("PUT", `/api/opportunities/${created.id}/stage`, { body: { stageId: WON } })).status,
        401
      )
    }))
})

describe("Stage History", () => {
  const history = (api: TestApi, as: string, id: string) => api.get(`/api/opportunities/${id}/history`, { as })

  it.effect("creating an Opportunity writes the first entry, from no Stage", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom")
      const res = yield* history(api, "u-grace", created.id)

      assert.strictEqual(res.status, 200)
      assert.strictEqual(res.body.length, 1)
      const { id, ...entry } = res.body[0]
      assert.match(id, /^sh-/)
      assert.deepStrictEqual(entry, {
        workspaceId: "ws-harbour",
        opportunityId: created.id,
        toStageId: QUALIFY,
        toStageName: "Qualify",
        changedAt: NOW,
        changedBy: "u-tom"
      })
    }))

  it.effect("every Stage change writes an entry with from- and to-Stage and the acting User, newest first", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom")
      yield* changeStage(api, "u-grace", created.id, { stageId: PROPOSE })
      yield* changeStage(api, "u-oliver", created.id, { stageId: WON })

      const res = yield* history(api, "u-tom", created.id)
      const summary = res.body.map((e: any) => [e.fromStageId, e.fromStageName, e.toStageId, e.toStageName, e.changedBy])
      assert.deepStrictEqual(summary, [
        [PROPOSE, "Propose", WON, "Won", "u-oliver"],
        [QUALIFY, "Qualify", PROPOSE, "Propose", "u-grace"],
        [undefined, undefined, QUALIFY, "Qualify", "u-tom"]
      ])
    }))

  it.effect("editing only the Closed Date writes no entry", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom", { stageId: WON })
      yield* changeStage(api, "u-tom", created.id, { stageId: WON, closedDate: "2026-02-28" })
      assert.strictEqual((yield* history(api, "u-tom", created.id)).body.length, 1)
    }))

  it.effect("answers 404 for another Workspace's or an unknown Opportunity", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom")
      const res = yield* history(api, "u-anna", created.id)
      assert.strictEqual(res.status, 404)
      assert.deepStrictEqual(res.body, { _tag: "NotFound", entity: "Opportunity", id: created.id })
      assert.strictEqual((yield* history(api, "u-tom", "op-nope")).status, 404)
    }))

  it.effect("has no endpoint to edit or delete an entry", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom")
      const [entry] = (yield* history(api, "u-tom", created.id)).body
      const path = `/api/opportunities/${created.id}/history`
      for (const [method, p] of [["PUT", `${path}/${entry.id}`], ["DELETE", `${path}/${entry.id}`], ["DELETE", path]]) {
        const res = yield* api.request(method!, p!, { as: "u-oliver", body: method === "PUT" ? entry : undefined })
        assert.strictEqual(res.status, 404, `${method} ${p}`)
      }
      assert.strictEqual((yield* history(api, "u-tom", created.id)).body.length, 1)
    }))

  it.effect("goes with its Opportunity when that is deleted", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom")
      assert.strictEqual((yield* api.request("DELETE", `/api/opportunities/${created.id}`, { as: "u-tom" })).status, 204)
      assert.strictEqual((yield* history(api, "u-tom", created.id)).status, 404)
    }))
})
