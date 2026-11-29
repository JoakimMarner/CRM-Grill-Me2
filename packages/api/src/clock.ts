// "Now" and "today" for handlers, both from the Effect Clock so tests can fix them.
import { utcCalendarDate } from "@crm/domain/overdue"
import { Clock, Effect } from "effect"

/** The current instant as an ISO timestamp, e.g. for `createdAt` / `updatedAt`. */
export const nowIso = Effect.map(Clock.currentTimeMillis, (ms) => new Date(ms).toISOString())

/** Today as the Clock's UTC calendar date (`YYYY-MM-DD`), the same rule the web app uses. */
export const today = Effect.map(Clock.currentTimeMillis, utcCalendarDate)
