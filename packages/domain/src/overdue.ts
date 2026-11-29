// Overdue: an Opportunity in an Open Stage whose Expected Close Date has passed.
// Plain TypeScript with no Effect import, so the web app can import it at runtime.

/**
 * The UTC calendar date (`YYYY-MM-DD`) of an instant in epoch milliseconds.
 * "Today" is always this date of the current instant, in the API (from the
 * Clock) and in the web app alike, whatever the browser's time zone.
 */
export const utcCalendarDate = (epochMillis: number): string => new Date(epochMillis).toISOString().slice(0, 10)

/**
 * `today` and `expectedCloseDate` are calendar dates (`YYYY-MM-DD`), which
 * compare correctly as strings.
 */
export const isOverdue = (
  opportunity: { readonly expectedCloseDate: string },
  stage: { readonly kind: string } | undefined,
  today: string
): boolean => stage?.kind === "open" && opportunity.expectedCloseDate < today
