// The fixed list of ISO 4217 currencies a Workspace may use. Plain TypeScript
// with no Effect import, so the web app can import it at runtime for its picker.
// Only currencies with two minor-unit digits are offered: Amounts are stored in
// minor units and only relabelled on a change, so every choice must keep the
// same number of decimals.
export const CURRENCIES = ["EUR", "GBP", "USD", "CHF", "SEK", "NOK", "DKK", "PLN", "CZK", "CAD", "AUD", "NZD"] as const
export type Currency = (typeof CURRENCIES)[number]
