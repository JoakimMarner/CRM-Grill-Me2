// The forecast calculator: a pure function from Opportunities, Stages, today
// and an optional Owner to the forecast rows. No I/O and no Effect services.
import type { ForecastRow, Opportunity, Stage } from "@crm/domain"
import { isOverdue } from "@crm/domain/overdue"

/** How many calendar months the forecast shows, starting with the current one. */
const MONTH_COUNT = 6

export interface ForecastInput {
  readonly opportunities: ReadonlyArray<Opportunity>
  readonly stages: ReadonlyArray<Stage>
  /** Calendar date `YYYY-MM-DD`. */
  readonly today: string
  /** When given, only this Owner's Opportunities count, in every column. */
  readonly ownerId?: string
}

/** `YYYY-MM` of the month `offset` months after the month of `date`. */
const monthAfter = (date: string, offset: number): string => {
  const index = Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1 + offset
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`
}

const sumAmounts = (opportunities: ReadonlyArray<Opportunity>) => opportunities.reduce((sum, o) => sum + o.amount, 0)

export const computeForecast = (input: ForecastInput): ReadonlyArray<ForecastRow> => {
  const { stages, today, ownerId } = input
  const opportunities = ownerId === undefined ? input.opportunities : input.opportunities.filter((o) => o.ownerId === ownerId)
  const stageById = new Map(stages.map((s) => [s.id, s]))
  const kindOf = (o: Opportunity) => stageById.get(o.stageId)?.kind
  const open = opportunities.filter((o) => kindOf(o) === "open")
  const overdue = open.filter((o) => isOverdue(o, stageById.get(o.stageId), today))
  const openIn = (month: string) =>
    open.filter((o) => !isOverdue(o, stageById.get(o.stageId), today) && o.expectedCloseDate.slice(0, 7) === month)
  const closedIn = (month: string) =>
    opportunities.filter((o) => kindOf(o) !== "open" && o.closedDate?.slice(0, 7) === month)

  /**
   * Amount × Win Probability summed exactly in hundredths of a minor unit,
   * then rounded half up once, so per-Opportunity rounding errors don't add up.
   */
  const weighted = (opportunities: ReadonlyArray<Opportunity>) => {
    const hundredths = opportunities.reduce((sum, o) => sum + o.amount * (stageById.get(o.stageId)?.winProbability ?? 0), 0)
    return Math.floor((hundredths + 50) / 100)
  }

  const months = Array.from({ length: MONTH_COUNT }, (_, i) => monthAfter(today, i))
  return [
    { period: "overdue", weightedForecast: weighted(overdue), openPipeline: sumAmounts(overdue) },
    ...months.map((period, i) => {
      const closed = closedIn(period)
      const won = closed.filter((o) => kindOf(o) === "won")
      // Win Rate only for the current month (future months haven't happened), and only if something closed.
      const winRate = i === 0 && closed.length > 0 ? { winRate: won.length / closed.length } : {}
      return {
        period,
        won: sumAmounts(won),
        weightedForecast: weighted(openIn(period)),
        openPipeline: sumAmounts(openIn(period)),
        ...winRate
      }
    })
  ]
}
