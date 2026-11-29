import { expect, type Page, test } from "@playwright/test"
import { signIn } from "./support/session.ts"

/** Picks an option in the shadcn Select labelled `label`. */
const choose = async (page: Page, label: string, option: string) => {
  await page.getByRole("combobox", { name: label }).click()
  await page.getByRole("option", { name: option, exact: true }).click()
}

/** The API's "today" is the Clock's UTC date, so the current month is the UTC month. */
const currentMonthLabel = () =>
  new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date())

/** "€1,234.50" -> 1234.5 */
const amountOf = (text: string) => Number(text.replace(/[^\d.]/g, ""))

const openForecastFor = async (page: Page, owner: string) => {
  await page.getByRole("banner").getByRole("link", { name: "Forecast" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Forecast")
  await choose(page, "Filter by Owner", owner)
}

const wonCell = (page: Page) =>
  page.getByRole("row").filter({ has: page.getByRole("rowheader", { name: currentMonthLabel() }) }).getByRole("cell").first()

test("an Opportunity moved to Won shows up in the current month's Won column of the forecast", async ({ page }) => {
  const name = `Forecast scanners ${Date.now()}`
  await page.goto("/")
  await signIn(page, "Mia Schmidt")

  await openForecastFor(page, "Mia Schmidt")
  await expect(page.getByRole("rowheader", { name: "Overdue" })).toBeVisible()
  const wonBefore = amountOf(await wonCell(page).innerText())

  await page.getByRole("banner").getByRole("link", { name: "Opportunities" }).click()
  await page.getByRole("link", { name: "New Opportunity" }).click()
  await page.getByLabel("Name").fill(name)
  await page.getByLabel("Amount").fill("4321.50")
  await page.getByLabel("Expected Close Date").fill("2099-01-31")
  await choose(page, "Company", "Alpenblick Hotels")
  await choose(page, "Stage", "Propose")
  await page.getByRole("button", { name: "Create Opportunity" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name)

  await choose(page, "Stage", "Won")
  await expect(page.getByLabel("Closed Date", { exact: true })).toHaveValue(/^\d{4}-\d{2}-\d{2}$/)

  await openForecastFor(page, "Mia Schmidt")
  // Cached rows may show first; the refetch brings in the new deal.
  await expect.poll(async () => amountOf(await wonCell(page).innerText())).toBeCloseTo(wonBefore + 4321.5, 2)
})
