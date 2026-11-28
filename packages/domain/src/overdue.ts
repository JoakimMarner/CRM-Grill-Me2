// Overdue: an Opportunity in an Open Stage whose Expected Close Date has passed.
// Plain TypeScript with no Effect import, so the web app can import it at runtime.

/**
 * `today` and `expectedCloseDate` are calendar dates (`YYYY-MM-DD`), which
 * compare correctly as strings.
 */
export const isOverdue = (
  opportunity: { readonly expectedCloseDate: string },
  stage: { readonly kind: string } | undefined,
  today: string
): boolean => stage?.kind === "open" && opportunity.expectedCloseDate < today
