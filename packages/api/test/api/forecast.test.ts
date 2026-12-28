import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { type TestApi, TestApi as Harness } from "../support/TestApi.ts"

// Seeded Harbour records (see seed.ts; its dates are relative to the Clock's day, 2026-03-15 by default).
// Overdue: Dover depot scheduling (Tom, Discover 20%, 2,400,000), Mersey smart meters (Tom, Negotiate 90%,
// 15,000,000) and Highland Outdoor web shop (Grace, Demo / Present 40%, 2,600,000).
// Rest of March: Caledonian export compliance (Oliver, Negotiate 90%, 2,950,000) and Fenland crop drones
// (Tom, Propose 60%, 4,100,000). April: Caledonian visitor centre tickets (Tom, Discover 20%, 650,000),
// Dover fleet telematics (Tom, Negotiate 90%, 5,250,000), Solent charter platform (Grace, Negotiate 90%, 3,200,000).
// Closed in March: only Solent dealer portal (Grace, Won today, 2,300,000).
// Nordlicht closed in March: only Hansa Medien newsletter platform (Anna, Won today, 980,000).
const BRISTOL = "co-hp-bristol-boatworks"
const WON = "st-ws-harbour-won"
const LOST = "st-ws-harbour-lost"
const PROPOSE = "st-ws-harbour-propose" // 60%
const NORDLICHT_WON = "st-ws-nordlicht-won"

const create = (api: TestApi, as: string, fields: Record<string, unknown>) =>
  Effect.map(
    api.request("POST", "/api/opportunities", {
      as,
      body: { name: "Forecast deal", amount: 100_000, expectedCloseDate: "2026-04-30", companyId: BRISTOL, ...fields }
    }),
    (res) => {
      assert.strictEqual(res.status, 201, JSON.stringify(res.body))
      return res.body
    }
  )

const forecast = (api: TestApi, as: string, query = "") =>
  Effect.map(api.get(`/api/forecast${query}`, { as }), (res) => {
    assert.strictEqual(res.status, 200, JSON.stringify(res.body))
    return res.body as ReadonlyArray<Record<string, unknown>>
  })

const rowOf = (rows: ReadonlyArray<Record<string, unknown>>, period: string) => rows.find((r) => r.period === period)

describe("GET /api/forecast", () => {
  it.effect("shows the Workspace's Overdue row and six months from the Clock's month", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const rows = yield* forecast(api, "u-grace")
      assert.deepStrictEqual(rows.map((r) => r.period), [
        "overdue",
        "2026-03",
        "2026-04",
        "2026-05",
        "2026-06",
        "2026-07",
        "2026-08"
      ])
      assert.deepStrictEqual(rowOf(rows, "overdue"), {
        period: "overdue",
        weightedForecast: 15_020_000,
        openPipeline: 20_000_000
      })
      assert.deepStrictEqual(rowOf(rows, "2026-03"), {
        period: "2026-03",
        won: 2_300_000,
        weightedForecast: 5_115_000,
        openPipeline: 7_050_000,
        winRate: 1
      })
    }))

  it.effect("counts a deal closed as Won today in the current month's Won and Win Rate", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const deal = yield* create(api, "u-grace", { stageId: PROPOSE })
      assert.deepStrictEqual(rowOf(yield* forecast(api, "u-grace"), "2026-04"), {
        period: "2026-04",
        won: 0,
        weightedForecast: 7_735_000 + 60_000,
        openPipeline: 9_100_000 + 100_000
      })

      const moved = yield* api.request("PUT", `/api/opportunities/${deal.id}/stage`, {
        as: "u-grace",
        body: { stageId: WON }
      })
      assert.strictEqual(moved.status, 200)
      yield* create(api, "u-tom", { stageId: LOST, amount: 50_000 })

      const rows = yield* forecast(api, "u-grace")
      assert.deepStrictEqual(rowOf(rows, "2026-03"), {
        period: "2026-03",
        won: 2_300_000 + 100_000,
        weightedForecast: 5_115_000,
        openPipeline: 7_050_000,
        winRate: 2 / 3
      })
      assert.deepStrictEqual(rowOf(rows, "2026-04"), {
        period: "2026-04",
        won: 0,
        weightedForecast: 7_735_000,
        openPipeline: 9_100_000
      })
    }))

  it.effect("takes today from the Clock as a UTC date", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make({ now: "2026-02-28T23:30:00Z" })
      const rows = yield* forecast(api, "u-tom")
      assert.strictEqual(rows[1]!.period, "2026-02")
      // The seed is applied on 2026-02-28 too: Solent dealer portal is Won "today", in February.
      assert.strictEqual(rowOf(rows, "2026-02")!.won, 2_300_000)
      assert.strictEqual(rowOf(rows, "overdue")!.openPipeline, 20_000_000)
    }))

  it.effect("filters every column by Owner", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      yield* create(api, "u-grace", { stageId: WON })
      yield* create(api, "u-tom", { stageId: WON, amount: 7_000 })

      const grace = yield* forecast(api, "u-tom", "?ownerId=u-grace")
      assert.deepStrictEqual(rowOf(grace, "overdue"), { period: "overdue", weightedForecast: 1_040_000, openPipeline: 2_600_000 })
      assert.strictEqual(rowOf(grace, "2026-03")!.won, 2_300_000 + 100_000)

      const tom = yield* forecast(api, "u-grace", "?ownerId=u-tom")
      assert.strictEqual(rowOf(tom, "overdue")!.openPipeline, 17_400_000)
      assert.strictEqual(rowOf(tom, "2026-03")!.won, 7_000)
    }))

  it.effect("is scoped to the acting User's Workspace", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      yield* create(api, "u-lukas", { stageId: NORDLICHT_WON, companyId: "co-nl-alpenblick" })

      const harbour = yield* forecast(api, "u-tom")
      assert.strictEqual(rowOf(harbour, "2026-03")!.won, 2_300_000)
      assert.strictEqual(rowOf(harbour, "overdue")!.openPipeline, 20_000_000)
      assert.strictEqual(rowOf(yield* forecast(api, "u-mia"), "2026-03")!.won, 980_000 + 100_000)
    }))

  it.effect("answers 404 for an Owner who is unknown or in another Workspace", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      for (const ownerId of ["u-lukas", "u-nobody"]) {
        const res = yield* api.get(`/api/forecast?ownerId=${ownerId}`, { as: "u-tom" })
        assert.strictEqual(res.status, 404)
        assert.deepStrictEqual(res.body, { _tag: "NotFound", entity: "User", id: ownerId })
      }
    }))

  it.effect("needs an acting User", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      assert.strictEqual((yield* api.get("/api/forecast")).status, 401)
    }))
})
