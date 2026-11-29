import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { type TestApi, TestApi as Harness } from "../support/TestApi.ts"

// Seeded Harbour records (see seed.ts). The default clock is 2026-03-15.
// Harbour's Overdue deals at that date: Dover depot scheduling (Tom, Discover 20%, 2,400,000)
// and Mersey smart meters (Tom, Negotiate 90%, 15,000,000). Nothing else falls in Mar-Aug 2026.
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
        weightedForecast: 13_980_000,
        openPipeline: 17_400_000
      })
      assert.deepStrictEqual(rowOf(rows, "2026-03"), { period: "2026-03", won: 0, weightedForecast: 0, openPipeline: 0 })
    }))

  it.effect("counts a deal closed as Won today in the current month's Won and Win Rate", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const deal = yield* create(api, "u-grace", { stageId: PROPOSE })
      assert.deepStrictEqual(rowOf(yield* forecast(api, "u-grace"), "2026-04"), {
        period: "2026-04",
        won: 0,
        weightedForecast: 60_000,
        openPipeline: 100_000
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
        won: 100_000,
        weightedForecast: 0,
        openPipeline: 0,
        winRate: 0.5
      })
      assert.deepStrictEqual(rowOf(rows, "2026-04"), { period: "2026-04", won: 0, weightedForecast: 0, openPipeline: 0 })
    }))

  it.effect("takes today from the Clock as a UTC date", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make({ now: "2026-02-28T23:30:00Z" })
      const rows = yield* forecast(api, "u-tom")
      assert.strictEqual(rows[1]!.period, "2026-02")
      // Fenland soil sensors, Won on 2026-02-11 (Tom); Dover depot (2026-02-20) is Overdue, Mersey (2026-02-06) too.
      assert.strictEqual(rowOf(rows, "2026-02")!.won, 2_750_000)
      assert.strictEqual(rowOf(rows, "overdue")!.openPipeline, 17_400_000)
    }))

  it.effect("filters every column by Owner", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      yield* create(api, "u-grace", { stageId: WON })
      yield* create(api, "u-tom", { stageId: WON, amount: 7_000 })

      const grace = yield* forecast(api, "u-tom", "?ownerId=u-grace")
      assert.deepStrictEqual(rowOf(grace, "overdue"), { period: "overdue", weightedForecast: 0, openPipeline: 0 })
      assert.strictEqual(rowOf(grace, "2026-03")!.won, 100_000)

      const tom = yield* forecast(api, "u-grace", "?ownerId=u-tom")
      assert.strictEqual(rowOf(tom, "overdue")!.openPipeline, 17_400_000)
      assert.strictEqual(rowOf(tom, "2026-03")!.won, 7_000)
    }))

  it.effect("is scoped to the acting User's Workspace", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      yield* create(api, "u-lukas", { stageId: NORDLICHT_WON, companyId: "co-nl-alpenblick" })

      const harbour = yield* forecast(api, "u-tom")
      assert.strictEqual(rowOf(harbour, "2026-03")!.won, 0)
      assert.strictEqual(rowOf(harbour, "overdue")!.openPipeline, 17_400_000)
      assert.strictEqual(rowOf(yield* forecast(api, "u-mia"), "2026-03")!.won, 100_000)

      // Another Workspace's Owner matches nothing here.
      const filtered = yield* forecast(api, "u-tom", "?ownerId=u-lukas")
      assert.isTrue(filtered.every((r) => r.openPipeline === 0 && (r.won ?? 0) === 0))
    }))

  it.effect("needs an acting User", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      assert.strictEqual((yield* api.get("/api/forecast")).status, 401)
    }))
})
