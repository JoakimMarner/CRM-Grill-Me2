import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { TestApi } from "../support/TestApi.ts"

// Seeded Harbour & Pine Ltd: Oliver is its Admin, Tom and Grace ordinary Users.
// Its default Pipeline is Qualify 10, Discover 20, Demo / Present 40, Propose 60,
// Negotiate 90, then Won 100, Lost 0, Cancelled 0. The clock is fixed at 2026-03-15.
const ADMIN = "u-oliver"
const BRISTOL = "co-hp-bristol-boatworks"
const QUALIFY = "st-ws-harbour-qualify"
const DISCOVER = "st-ws-harbour-discover"
const DEMO = "st-ws-harbour-demo"
const PROPOSE = "st-ws-harbour-propose"
const NEGOTIATE = "st-ws-harbour-negotiate"
const WON = "st-ws-harbour-won"
const LOST = "st-ws-harbour-lost"
const CANCELLED = "st-ws-harbour-cancelled"
const OPEN = [QUALIFY, DISCOVER, DEMO, PROPOSE, NEGOTIATE]
const NORDLICHT_QUALIFY = "st-ws-nordlicht-qualify"
const NOW = "2026-03-15T12:00:00.000Z"

const stages = (api: TestApi, as = "u-tom") => Effect.map(api.get("/api/stages", { as }), (res) => res.body as Array<any>)
const names = (api: TestApi) => Effect.map(stages(api), (list) => list.map((s) => s.name))

const addStage = (api: TestApi, body: unknown, as = ADMIN) => api.request("POST", "/api/stages", { as, body })
const updateStage = (api: TestApi, id: string, body: unknown, as = ADMIN) =>
  api.request("PUT", `/api/stages/${id}`, { as, body })
const reorder = (api: TestApi, openStageIds: ReadonlyArray<string>, as = ADMIN) =>
  api.request("PUT", "/api/stages/order", { as, body: { openStageIds } })
const removeStage = (api: TestApi, id: string, targetStageId?: string, as = ADMIN) =>
  api.request("DELETE", `/api/stages/${id}${targetStageId ? `?targetStageId=${targetStageId}` : ""}`, { as })

const createOpportunity = (api: TestApi, stageId: string, name = "Fleet refit") =>
  Effect.map(
    api.request("POST", "/api/opportunities", {
      as: "u-tom",
      body: { name, amount: 100_000, expectedCloseDate: "2026-05-31", stageId, companyId: BRISTOL }
    }),
    (res) => {
      assert.strictEqual(res.status, 201, JSON.stringify(res.body))
      return res.body
    }
  )

const opportunitiesIn = (api: TestApi, stageId: string) =>
  Effect.map(api.get("/api/opportunities", { as: "u-tom" }), (res) => res.body.filter((o: any) => o.stageId === stageId))

describe("Pipeline settings are Admin only", () => {
  const attempts = [
    ["add a Stage", (api: TestApi, as: string) => addStage(api, { name: "Pilot", winProbability: 50 }, as)],
    ["rename a Stage", (api: TestApi, as: string) => updateStage(api, QUALIFY, { name: "Lead", winProbability: 10 }, as)],
    ["reorder Stages", (api: TestApi, as: string) => reorder(api, [...OPEN].reverse(), as)],
    ["remove a Stage", (api: TestApi, as: string) => removeStage(api, DISCOVER, QUALIFY, as)]
  ] as const
  for (const [what, attempt] of attempts) {
    it.effect(`refuses an ordinary User who tries to ${what} with 403 and changes nothing`, () =>
      Effect.gen(function*() {
        const api = yield* TestApi.make()
        const before = yield* stages(api)
        const res = yield* attempt(api, "u-tom")
        assert.strictEqual(res.status, 403)
        assert.strictEqual(res.body._tag, "Forbidden")
        assert.deepStrictEqual(yield* stages(api), before)
      }))
  }
})

describe("adding an Open Stage", () => {
  it.effect("adds it after the Open Stages, before the Closed Stages", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const res = yield* addStage(api, { name: "Pilot", winProbability: 75 })

      assert.strictEqual(res.status, 201)
      assert.include(res.body, {
        workspaceId: "ws-harbour",
        name: "Pilot",
        winProbability: 75,
        kind: "open",
        createdAt: NOW,
        updatedAt: NOW
      })
      assert.deepStrictEqual(yield* names(api), [
        "Qualify",
        "Discover",
        "Demo / Present",
        "Propose",
        "Negotiate",
        "Pilot",
        "Won",
        "Lost",
        "Cancelled"
      ])
    }))

  it.effect("lets Opportunities be created in the new Stage", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const stage = (yield* addStage(api, { name: "Pilot", winProbability: 75 })).body
      const created = yield* createOpportunity(api, stage.id)
      assert.strictEqual(created.stageId, stage.id)
    }))

  it.effect("adds it to the Admin's own Workspace only", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      yield* addStage(api, { name: "Pilot", winProbability: 75 })
      const nordlicht = yield* stages(api, "u-anna")
      assert.strictEqual(nordlicht.length, 8)
    }))

  for (const name of ["Negotiate", "won", "  qualify  "]) {
    it.effect(`rejects the duplicate name "${name}" with 409`, () =>
      Effect.gen(function*() {
        const api = yield* TestApi.make()
        const res = yield* addStage(api, { name, winProbability: 50 })
        assert.strictEqual(res.status, 409)
        assert.strictEqual(res.body._tag, "StageNameTaken")
        assert.strictEqual((yield* stages(api)).length, 8)
      }))
  }

  it.effect("allows a name used by another Workspace", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      yield* addStage(api, { name: "Pilot", winProbability: 50 }, "u-anna")
      assert.strictEqual((yield* addStage(api, { name: "Pilot", winProbability: 50 })).status, 201)
    }))

  for (
    const [what, body] of [
      ["a Win Probability above 100", { name: "Pilot", winProbability: 101 }],
      ["a negative Win Probability", { name: "Pilot", winProbability: -1 }],
      ["a fractional Win Probability", { name: "Pilot", winProbability: 12.5 }],
      ["a blank name", { name: "  ", winProbability: 50 }]
    ] as const
  ) {
    it.effect(`rejects ${what} with 400`, () =>
      Effect.gen(function*() {
        const api = yield* TestApi.make()
        assert.strictEqual((yield* addStage(api, body)).status, 400)
      }))
  }
})

describe("updating a Stage", () => {
  it.effect("renames an Open Stage and changes its Win Probability", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const res = yield* updateStage(api, PROPOSE, { name: "Proposal", winProbability: 65 })

      assert.strictEqual(res.status, 200)
      assert.include(res.body, { id: PROPOSE, name: "Proposal", winProbability: 65, kind: "open" })
      assert.deepStrictEqual((yield* stages(api)).find((s) => s.id === PROPOSE), res.body)
    }))

  it.effect("accepts Win Probabilities of 0 and 100 for an Open Stage", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      assert.strictEqual((yield* updateStage(api, QUALIFY, { name: "Qualify", winProbability: 0 })).status, 200)
      assert.strictEqual((yield* updateStage(api, NEGOTIATE, { name: "Negotiate", winProbability: 100 })).status, 200)
    }))

  it.effect("renames a Closed Stage", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const res = yield* updateStage(api, WON, { name: "Closed Won", winProbability: 100 })
      assert.strictEqual(res.status, 200)
      assert.include(res.body, { id: WON, name: "Closed Won", winProbability: 100, kind: "won" })
      assert.deepStrictEqual((yield* names(api)).slice(5), ["Closed Won", "Lost", "Cancelled"])
    }))

  for (
    const [stageId, winProbability] of [[WON, 90], [LOST, 10], [CANCELLED, 5]] as const
  ) {
    it.effect(`rejects changing ${stageId}'s fixed Win Probability with 409`, () =>
      Effect.gen(function*() {
        const api = yield* TestApi.make()
        const before = (yield* stages(api)).find((s) => s.id === stageId)
        const res = yield* updateStage(api, stageId, { name: "Renamed", winProbability })
        assert.strictEqual(res.status, 409)
        assert.strictEqual(res.body._tag, "ClosedStageProbabilityFixed")
        assert.deepStrictEqual((yield* stages(api)).find((s) => s.id === stageId), before)
      }))
  }

  it.effect("rejects renaming to another Stage's name with 409", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const res = yield* updateStage(api, PROPOSE, { name: "lost", winProbability: 60 })
      assert.strictEqual(res.status, 409)
      assert.strictEqual(res.body._tag, "StageNameTaken")
    }))

  it.effect("allows keeping a Stage's own name, or changing only its case", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      assert.strictEqual((yield* updateStage(api, PROPOSE, { name: "Propose", winProbability: 70 })).status, 200)
      assert.strictEqual((yield* updateStage(api, PROPOSE, { name: "PROPOSE", winProbability: 70 })).status, 200)
    }))

  it.effect("answers 404 for another Workspace's Stage", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const res = yield* updateStage(api, NORDLICHT_QUALIFY, { name: "Lead", winProbability: 10 })
      assert.strictEqual(res.status, 404)
      assert.deepStrictEqual(res.body, { _tag: "NotFound", entity: "Stage", id: NORDLICHT_QUALIFY })
    }))

  it.effect("keeps old Stage names in Stage History written before a rename", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const created = yield* createOpportunity(api, QUALIFY)
      yield* updateStage(api, QUALIFY, { name: "Lead", winProbability: 10 })
      const history = (yield* api.get(`/api/opportunities/${created.id}/history`, { as: "u-tom" })).body
      assert.strictEqual(history[0].toStageName, "Qualify")
    }))
})

describe("reordering Open Stages", () => {
  it.effect("puts the Open Stages in the given order, keeping the Closed Stages last", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const res = yield* reorder(api, [NEGOTIATE, QUALIFY, PROPOSE, DISCOVER, DEMO])

      assert.strictEqual(res.status, 200)
      const expected = [NEGOTIATE, QUALIFY, PROPOSE, DISCOVER, DEMO, WON, LOST, CANCELLED]
      assert.deepStrictEqual(res.body.map((s: any) => s.id), expected)
      assert.deepStrictEqual((yield* stages(api)).map((s) => s.id), expected)
    }))

  it.effect("keeps a newly added Stage before the Closed Stages after a reorder", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const pilot = (yield* addStage(api, { name: "Pilot", winProbability: 50 })).body
      yield* reorder(api, [pilot.id, ...OPEN])
      yield* addStage(api, { name: "Contract", winProbability: 95 })
      assert.deepStrictEqual(yield* names(api), [
        "Pilot",
        "Qualify",
        "Discover",
        "Demo / Present",
        "Propose",
        "Negotiate",
        "Contract",
        "Won",
        "Lost",
        "Cancelled"
      ])
    }))

  for (
    const [what, ids] of [
      ["leaves out an Open Stage", OPEN.slice(1)],
      ["lists an Open Stage twice", [...OPEN, QUALIFY]],
      ["includes a Closed Stage", [...OPEN, WON]],
      ["includes another Workspace's Stage", [...OPEN.slice(1), NORDLICHT_QUALIFY]]
    ] as const
  ) {
    it.effect(`rejects an order that ${what} with 409`, () =>
      Effect.gen(function*() {
        const api = yield* TestApi.make()
        const before = yield* stages(api)
        const res = yield* reorder(api, ids)
        assert.strictEqual(res.status, 409)
        assert.strictEqual(res.body._tag, "StageOrderMismatch")
        assert.deepStrictEqual(res.body.openStageIds, OPEN)
        assert.deepStrictEqual(yield* stages(api), before)
      }))
  }
})

describe("removing an Open Stage", () => {
  it.effect("removes an empty Open Stage without a target", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const pilot = (yield* addStage(api, { name: "Pilot", winProbability: 50 })).body
      const res = yield* removeStage(api, pilot.id)
      assert.strictEqual(res.status, 204)
      assert.notInclude((yield* stages(api)).map((s) => s.id), pilot.id)
    }))

  it.effect("requires a target Stage while it holds Opportunities (409 with the count)", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const pilot = (yield* addStage(api, { name: "Pilot", winProbability: 50 })).body
      yield* createOpportunity(api, pilot.id, "One")
      yield* createOpportunity(api, pilot.id, "Two")
      const res = yield* removeStage(api, pilot.id)
      assert.strictEqual(res.status, 409)
      assert.deepStrictEqual(res.body, { _tag: "TargetStageRequired", stageId: pilot.id, opportunities: 2 })
      assert.include((yield* stages(api)).map((s) => s.id), pilot.id)
    }))

  it.effect("rejects its own id as the target with 409", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const res = yield* removeStage(api, QUALIFY, QUALIFY)
      assert.strictEqual(res.status, 409)
      assert.strictEqual(res.body._tag, "TargetStageRequired")
    }))

  it.effect("answers 404 for an unknown or other-Workspace target Stage", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const res = yield* removeStage(api, QUALIFY, NORDLICHT_QUALIFY)
      assert.strictEqual(res.status, 404)
      assert.deepStrictEqual(res.body, { _tag: "NotFound", entity: "Stage", id: NORDLICHT_QUALIFY })
      assert.strictEqual((yield* stages(api)).length, 8)
    }))

  it.effect("moves its Opportunities to an Open target, writing Stage History by the Admin", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const pilot = (yield* addStage(api, { name: "Pilot", winProbability: 50 })).body
      const one = yield* createOpportunity(api, pilot.id, "One")
      const two = yield* createOpportunity(api, pilot.id, "Two")

      assert.strictEqual((yield* removeStage(api, pilot.id, PROPOSE)).status, 204)

      const moved = (yield* opportunitiesIn(api, PROPOSE)).filter((o: any) => [one.id, two.id].includes(o.id))
      assert.strictEqual(moved.length, 2)
      for (const o of moved) assert.notProperty(o, "closedDate")
      for (const o of [one, two]) {
        const history = (yield* api.get(`/api/opportunities/${o.id}/history`, { as: "u-tom" })).body
        assert.strictEqual(history.length, 2)
        assert.include(history[0], {
          fromStageName: "Pilot",
          toStageId: PROPOSE,
          toStageName: "Propose",
          changedBy: ADMIN,
          changedAt: NOW
        })
        // The removed Stage's id is gone from every entry; its name stays.
        assert.notProperty(history[0], "fromStageId")
        assert.strictEqual(history[1].toStageName, "Pilot")
        assert.notProperty(history[1], "toStageId")
      }
    }))

  it.effect("drops the removed Stage's id from older Stage History, keeping the names", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const pilot = (yield* addStage(api, { name: "Pilot", winProbability: 50 })).body
      const created = yield* createOpportunity(api, PROPOSE)
      const moveTo = (stageId: string) =>
        api.request("PUT", `/api/opportunities/${created.id}/stage`, { as: "u-tom", body: { stageId } })
      assert.strictEqual((yield* moveTo(pilot.id)).status, 200)
      assert.strictEqual((yield* moveTo(PROPOSE)).status, 200)

      assert.strictEqual((yield* removeStage(api, pilot.id)).status, 204)

      const history = (yield* api.get(`/api/opportunities/${created.id}/history`, { as: "u-tom" })).body
      assert.deepStrictEqual(
        history.map(({ fromStageId, fromStageName, toStageId, toStageName }: any) => ({
          fromStageId,
          fromStageName,
          toStageId,
          toStageName
        })),
        [
          { fromStageId: undefined, fromStageName: "Pilot", toStageId: PROPOSE, toStageName: "Propose" },
          { fromStageId: PROPOSE, fromStageName: "Propose", toStageId: undefined, toStageName: "Pilot" },
          { fromStageId: undefined, fromStageName: undefined, toStageId: PROPOSE, toStageName: "Propose" }
        ]
      )
    }))

  it.effect("moves its Opportunities to a Closed target, setting the Closed Date to today", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const created = yield* createOpportunity(api, DISCOVER)
      assert.strictEqual((yield* removeStage(api, DISCOVER, LOST)).status, 204)

      const moved = (yield* api.get(`/api/opportunities/${created.id}`, { as: "u-tom" })).body
      assert.strictEqual(moved.stageId, LOST)
      assert.strictEqual(moved.closedDate, "2026-03-15")
      const history = (yield* api.get(`/api/opportunities/${created.id}/history`, { as: "u-tom" })).body
      assert.include(history[0], { fromStageName: "Discover", toStageName: "Lost", changedBy: ADMIN })
    }))

  it.effect("moves seeded Opportunities too, leaving other Stages' Opportunities alone", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const inNegotiate = (yield* opportunitiesIn(api, NEGOTIATE)).map((o: any) => o.id)
      const inPropose = (yield* opportunitiesIn(api, PROPOSE)).map((o: any) => o.id)
      assert.isAbove(inNegotiate.length, 0)

      yield* removeStage(api, NEGOTIATE, PROPOSE)

      assert.sameMembers((yield* opportunitiesIn(api, PROPOSE)).map((o: any) => o.id), [...inPropose, ...inNegotiate])
      assert.deepStrictEqual(yield* names(api), ["Qualify", "Discover", "Demo / Present", "Propose", "Won", "Lost", "Cancelled"])
    }))

  it.effect("keeps removing Stages down to the last Open Stage, which can't be removed (409)", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      for (const id of [DISCOVER, DEMO, PROPOSE, NEGOTIATE]) {
        assert.strictEqual((yield* removeStage(api, id, QUALIFY)).status, 204)
      }
      const res = yield* removeStage(api, QUALIFY, WON)
      assert.strictEqual(res.status, 409)
      assert.deepStrictEqual(res.body, { _tag: "LastOpenStage", stageId: QUALIFY })
      assert.deepStrictEqual(yield* names(api), ["Qualify", "Won", "Lost", "Cancelled"])
    }))

  for (const stageId of [WON, LOST, CANCELLED]) {
    it.effect(`rejects removing the Closed Stage ${stageId} with 409`, () =>
      Effect.gen(function*() {
        const api = yield* TestApi.make()
        const res = yield* removeStage(api, stageId, QUALIFY)
        assert.strictEqual(res.status, 409)
        assert.deepStrictEqual(res.body, { _tag: "ClosedStageNotRemovable", stageId })
        assert.strictEqual((yield* stages(api)).length, 8)
      }))
  }

  it.effect("answers 404 for another Workspace's Stage", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const res = yield* removeStage(api, NORDLICHT_QUALIFY)
      assert.strictEqual(res.status, 404)
      assert.strictEqual((yield* stages(api, "u-anna")).length, 8)
    }))
})
