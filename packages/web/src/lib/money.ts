// Amounts are stored as integer minor units of the Workspace's currency.

/** Digits after the decimal point for a currency (2 for EUR, 0 for JPY). */
const fractionDigits = (currency: string) =>
  new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2

/** e.g. 123450 EUR -> "€1,234.50". */
export const formatAmount = (minorUnits: number, currency: string) =>
  new Intl.NumberFormat('en', { style: 'currency', currency }).format(minorUnits / 10 ** fractionDigits(currency))

/** "1234.5" -> 123450 for EUR; undefined if it isn't a non-negative amount with at most the currency's decimals. */
export const parseAmount = (text: string, currency: string): number | undefined => {
  const digits = fractionDigits(currency)
  const match = /^(\d+)(?:\.(\d*))?$/.exec(text.trim().replace(/,/g, ''))
  if (!match || (match[2]?.length ?? 0) > digits) return undefined
  return Number(match[1]) * 10 ** digits + Number((match[2] ?? '').padEnd(digits, '0') || 0)
}

/** 123450 EUR -> "1234.50", for an editable input. */
export const amountInputValue = (minorUnits: number, currency: string) =>
  (minorUnits / 10 ** fractionDigits(currency)).toFixed(fractionDigits(currency))
