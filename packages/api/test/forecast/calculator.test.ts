import type { Opportunity, Stage } from "@crm/domain"
import { describe, expect, it } from "vitest"
import { computeForecast } from "../../src/forecast.ts"

// A small Pipeline: two Open Stages and the three Closed Stages.
const stage = (id: string, kind: Stage["kind"], winProbability: number, position: number) =>
  ({ id, workspaceId: "ws", name: id, position, winProbability, kind }) as Stage
const STAGES = [
  stage("qualify", "open", 10, 0),
  stage("propose", "open", 60, 1),
  stage("won", "won", 100, 2),
  stage("lost", "lost", 0, 3),
  stage("cancelled", "cancelled", 0, 4)
]

let next = 0
const opp = (fields: {
  amount: number
  stageId: string
  expectedCloseDate: string
  closedDate?: string
  ownerId?: string
}) =>
  ({
    id: `op-${next++}`,
    workspaceId: "ws",
    name: "deal",
    companyId: "co",
    createdBy: "u-a",
    createdAt: "",
    updatedAt: "",
    ownerId: "u-a",
    ...fields
  }) as Opportunity

const TODAY = "2026-03-15"
const MONTHS = ["2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08"]

const forecast = (opportunities: ReadonlyArray<Opportunity>, today = TODAY, ownerId?: string) =>
  computeForecast({ opportunities, stages: STAGES, today, ...(ownerId ? { ownerId } : {}) })

const row = (rows: ReturnType<typeof forecast>, period: string) => {
  const found = rows.find((r) => r.period === period)
  if (!found) throw new Error(`no row ${period}`)
  return found
}

describe("forecast rows", () => {
  it("are Overdue, then the current month and the next five, all empty with no Opportunities", () => {
    expect(forecast([])).toEqual([
      { period: "overdue", weightedForecast: 0, openPipeline: 0 },
      ...MONTHS.map((period) => ({ period, won: 0, weightedForecast: 0, openPipeline: 0 }))
    ])
  })

  it.each([
    { today: "2026-03-01", months: MONTHS },
    { today: "2026-03-31", months: MONTHS },
    { today: "2026-11-30", months: ["2026-11", "2026-12", "2027-01", "2027-02", "2027-03", "2027-04"] },
    { today: "2026-12-01", months: ["2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05"] }
  ])("on $today cover the months $months", ({ months, today }) => {
    expect(forecast([], today).map((r) => r.period)).toEqual(["overdue", ...months])
  })
})

describe("Won", () => {
  it.each([
    { closedDate: "2026-03-01", period: "2026-03", note: "first day of the current month" },
    { closedDate: "2026-03-31", period: "2026-03", note: "last day of the current month" },
    { closedDate: "2026-04-01", period: "2026-04", note: "first day of the next month" },
    { closedDate: "2026-08-31", period: "2026-08", note: "last day of the last month" }
  ])("counts a Won deal closed on $closedDate in $period ($note)", ({ closedDate, period }) => {
    const rows = forecast([opp({ amount: 1000, stageId: "won", expectedCloseDate: "2025-01-01", closedDate })])
    expect(row(rows, period).won).toBe(1000)
    expect(rows.filter((r) => r.won).map((r) => r.period)).toEqual([period])
  })

  it("sums by Closed Date, not Expected Close Date, so backfilled deals land in their Closed Date's month", () => {
    const rows = forecast([
      opp({ amount: 500, stageId: "won", expectedCloseDate: "2026-07-10", closedDate: "2026-03-02" }),
      opp({ amount: 250, stageId: "won", expectedCloseDate: "2026-01-10", closedDate: "2026-03-20" })
    ])
    expect(row(rows, "2026-03").won).toBe(750)
    expect(row(rows, "2026-07").won).toBe(0)
  })

  it("ignores Won deals closed before the current month or after the last month", () => {
    const rows = forecast([
      opp({ amount: 500, stageId: "won", expectedCloseDate: "2026-02-10", closedDate: "2026-02-28" }),
      opp({ amount: 500, stageId: "won", expectedCloseDate: "2026-09-01", closedDate: "2026-09-01" })
    ])
    expect(rows.map((r) => r.won ?? 0)).toEqual([0, 0, 0, 0, 0, 0, 0])
  })

  it("leaves out Lost and Cancelled deals", () => {
    const rows = forecast([
      opp({ amount: 500, stageId: "lost", expectedCloseDate: "2026-03-10", closedDate: "2026-03-10" }),
      opp({ amount: 700, stageId: "cancelled", expectedCloseDate: "2026-03-10", closedDate: "2026-03-10" })
    ])
    expect(row(rows, "2026-03").won).toBe(0)
  })
})

describe("Weighted Forecast and Open Pipeline", () => {
  it("sum Opportunities in Open Stages by Expected Close Date month, weighted by their Stage's Win Probability", () => {
    const rows = forecast([
      opp({ amount: 10_000, stageId: "qualify", expectedCloseDate: "2026-04-01" }), // 10%
      opp({ amount: 20_000, stageId: "propose", expectedCloseDate: "2026-04-30" }), // 60%
      opp({ amount: 5_000, stageId: "propose", expectedCloseDate: "2026-08-31" })
    ])
    expect(row(rows, "2026-04")).toMatchObject({ weightedForecast: 13_000, openPipeline: 30_000 })
    expect(row(rows, "2026-08")).toMatchObject({ weightedForecast: 3_000, openPipeline: 5_000 })
    expect(row(rows, "2026-05")).toMatchObject({ weightedForecast: 0, openPipeline: 0 })
  })

  it("leave out closed deals, whatever their Expected Close Date", () => {
    const rows = forecast([
      opp({ amount: 10_000, stageId: "won", expectedCloseDate: "2026-04-10", closedDate: "2026-03-01" }),
      opp({ amount: 10_000, stageId: "lost", expectedCloseDate: "2026-04-10", closedDate: "2026-03-01" })
    ])
    expect(row(rows, "2026-04")).toMatchObject({ weightedForecast: 0, openPipeline: 0 })
  })

  it("count a reopened deal (back in an Open Stage, no Closed Date) as open, not Won", () => {
    const rows = forecast([opp({ amount: 8_000, stageId: "propose", expectedCloseDate: "2026-03-20" })])
    expect(row(rows, "2026-03")).toEqual({ period: "2026-03", won: 0, weightedForecast: 4_800, openPipeline: 8_000 })
  })

  it("ignore open deals expected after the last month", () => {
    const rows = forecast([opp({ amount: 8_000, stageId: "propose", expectedCloseDate: "2026-09-01" })])
    expect(rows.every((r) => r.openPipeline === 0)).toBe(true)
  })

  it.each([
    { amounts: [5], probability: "qualify", weighted: 1, note: "0.5 rounds up" },
    { amounts: [4], probability: "qualify", weighted: 0, note: "0.4 rounds down" },
    { amounts: [15], probability: "qualify", weighted: 2, note: "1.5 rounds up" },
    { amounts: [3, 3], probability: "qualify", weighted: 1, note: "rounded once on the total (0.6), not per deal (0 + 0)" },
    { amounts: [1, 1, 1], probability: "propose", weighted: 2, note: "1.8 rounds up" },
    { amounts: [12_345], probability: "propose", weighted: 7_407, note: "7407.0" },
    { amounts: [99_999_999], probability: "propose", weighted: 59_999_999, note: "59999999.4 rounds down" }
  ])("round the Weighted Forecast half up to a minor unit: $note", ({ amounts, probability, weighted }) => {
    const rows = forecast(amounts.map((amount) => opp({ amount, stageId: probability, expectedCloseDate: "2026-05-05" })))
    expect(row(rows, "2026-05").weightedForecast).toBe(weighted)
  })
})

describe("Overdue", () => {
  it.each([
    { expectedCloseDate: "2026-03-14", period: "overdue", note: "yesterday is Overdue" },
    { expectedCloseDate: "2026-03-01", period: "overdue", note: "earlier this month is Overdue, not the current month" },
    { expectedCloseDate: "2025-06-30", period: "overdue", note: "long ago is Overdue" },
    { expectedCloseDate: "2026-03-15", period: "2026-03", note: "today is not Overdue" },
    { expectedCloseDate: "2026-03-31", period: "2026-03", note: "later this month is the current month" }
  ])("an open deal expected on $expectedCloseDate goes in $period ($note)", ({ expectedCloseDate, period }) => {
    const rows = forecast([opp({ amount: 1_000, stageId: "propose", expectedCloseDate })])
    expect(rows.filter((r) => r.openPipeline > 0).map((r) => r.period)).toEqual([period])
    expect(row(rows, period)).toMatchObject({ weightedForecast: 600, openPipeline: 1_000 })
  })

  it("holds only Weighted Forecast and Open Pipeline, never Won or Win Rate", () => {
    const rows = forecast([
      opp({ amount: 1_000, stageId: "qualify", expectedCloseDate: "2026-02-01" }),
      opp({ amount: 3_000, stageId: "propose", expectedCloseDate: "2026-03-10" }),
      opp({ amount: 9_000, stageId: "won", expectedCloseDate: "2026-02-01", closedDate: "2026-02-01" })
    ])
    expect(row(rows, "overdue")).toEqual({ period: "overdue", weightedForecast: 1_900, openPipeline: 4_000 })
  })

  it("excludes closed deals whose Expected Close Date has passed", () => {
    const rows = forecast([opp({ amount: 9_000, stageId: "lost", expectedCloseDate: "2026-02-01", closedDate: "2026-03-02" })])
    expect(row(rows, "overdue")).toMatchObject({ weightedForecast: 0, openPipeline: 0 })
  })
})

describe("Win Rate", () => {
  const closed = (stageId: string, closedDate: string) =>
    opp({ amount: 1_000, stageId, expectedCloseDate: "2026-01-01", closedDate })

  it.each([
    { stages: ["won"], winRate: 1, note: "one Won" },
    { stages: ["won", "lost"], winRate: 0.5, note: "Lost counts as closed" },
    { stages: ["won", "cancelled", "lost"], winRate: 1 / 3, note: "Cancelled counts as closed" },
    { stages: ["lost", "cancelled"], winRate: 0, note: "nothing Won is 0, not none" }
  ])("is Won count ÷ closed count in the current month: $note", ({ stages, winRate }) => {
    const rows = forecast(stages.map((stageId) => closed(stageId, "2026-03-05")))
    expect(row(rows, "2026-03").winRate).toBeCloseTo(winRate)
  })

  it("counts by Closed Date month: a deal closed last month doesn't count this month", () => {
    const rows = forecast([closed("won", "2026-03-05"), closed("lost", "2026-02-27")])
    expect(row(rows, "2026-03").winRate).toBe(1)
  })

  it("ignores reopened deals, which have no Closed Date", () => {
    const rows = forecast([
      closed("won", "2026-03-05"),
      opp({ amount: 1, stageId: "qualify", expectedCloseDate: "2026-03-20" })
    ])
    expect(row(rows, "2026-03").winRate).toBe(1)
  })

  it("is none for a month in which nothing closed", () => {
    expect(row(forecast([]), "2026-03")).not.toHaveProperty("winRate")
  })

  it("is none for future months and for Overdue, even with deals closed in those months", () => {
    const rows = forecast([closed("won", "2026-04-02"), closed("lost", "2026-06-02")])
    expect(row(rows, "2026-04").won).toBe(1_000)
    expect(rows.filter((r) => "winRate" in r)).toEqual([])
  })
})

describe("Owner filter", () => {
  const deals = [
    opp({ amount: 1_000, stageId: "won", expectedCloseDate: "2026-03-01", closedDate: "2026-03-02", ownerId: "u-a" }),
    opp({ amount: 2_000, stageId: "won", expectedCloseDate: "2026-03-01", closedDate: "2026-03-02", ownerId: "u-b" }),
    opp({ amount: 4_000, stageId: "lost", expectedCloseDate: "2026-03-01", closedDate: "2026-03-02", ownerId: "u-b" }),
    opp({ amount: 10_000, stageId: "propose", expectedCloseDate: "2026-04-10", ownerId: "u-a" }),
    opp({ amount: 20_000, stageId: "propose", expectedCloseDate: "2026-04-10", ownerId: "u-b" }),
    opp({ amount: 30_000, stageId: "qualify", expectedCloseDate: "2026-01-10", ownerId: "u-b" })
  ]

  it.each([
    {
      ownerId: undefined,
      overdue: { weightedForecast: 3_000, openPipeline: 30_000 },
      march: { won: 3_000, winRate: 2 / 3 },
      april: { weightedForecast: 18_000, openPipeline: 30_000 }
    },
    {
      ownerId: "u-a",
      overdue: { weightedForecast: 0, openPipeline: 0 },
      march: { won: 1_000, winRate: 1 },
      april: { weightedForecast: 6_000, openPipeline: 10_000 }
    },
    {
      ownerId: "u-b",
      overdue: { weightedForecast: 3_000, openPipeline: 30_000 },
      march: { won: 2_000, winRate: 0.5 },
      april: { weightedForecast: 12_000, openPipeline: 20_000 }
    },
    {
      ownerId: "u-nobody",
      overdue: { weightedForecast: 0, openPipeline: 0 },
      march: { won: 0, winRate: undefined },
      april: { weightedForecast: 0, openPipeline: 0 }
    }
  ])("applies to every column (Owner $ownerId)", ({ april, march, overdue, ownerId }) => {
    const rows = forecast(deals, TODAY, ownerId)
    expect(row(rows, "overdue")).toMatchObject(overdue)
    expect(row(rows, "2026-03").won).toBe(march.won)
    if (march.winRate === undefined) expect(row(rows, "2026-03")).not.toHaveProperty("winRate")
    else expect(row(rows, "2026-03").winRate).toBeCloseTo(march.winRate)
    expect(row(rows, "2026-04")).toMatchObject(april)
  })
})
