import { expect, type Page, test } from "@playwright/test"
import { signIn } from "./support/session.ts"

/** Picks an option in the shadcn Select labelled `label`. */
const choose = async (page: Page, label: string, option: string) => {
  await page.getByRole("combobox", { name: label }).click()
  await page.getByRole("option", { name: option, exact: true }).click()
}

const createOpportunity = async (page: Page, name: string, stage: string) => {
  await page.getByRole("banner").getByRole("link", { name: "Opportunities" }).click()
  await page.getByRole("link", { name: "New Opportunity" }).click()
  await page.getByLabel("Name").fill(name)
  await page.getByLabel("Amount").fill("2500")
  await page.getByLabel("Expected Close Date").fill("2099-03-31")
  await choose(page, "Company", "Dover Freight")
  await choose(page, "Stage", stage)
  await page.getByRole("button", { name: "Create Opportunity" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name)
}

/** The UTC date `days` before today: the seed writes its dates relative to the day it is applied. */
const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

const closedDate = (page: Page) => page.getByLabel("Closed Date", { exact: true })

const historyRows = (page: Page) => page.getByRole("tabpanel", { name: "History" }).getByRole("listitem")

test("a User closes an Opportunity as Won, edits its Closed Date, reopens it, and sees it all in History", async ({ page }) => {
  const name = `Harbour cranes ${Date.now()}`
  await page.goto("/")
  await signIn(page, "Tom Reid")
  await createOpportunity(page, name, "Qualify")
  await expect(closedDate(page)).toHaveCount(0)

  await choose(page, "Stage", "Won")
  await expect(closedDate(page)).toHaveValue(/^\d{4}-\d{2}-\d{2}$/) // today

  await closedDate(page).fill("2026-02-01")
  await page.getByRole("button", { name: "Save Closed Date" }).click()
  await page.reload()
  await expect(closedDate(page)).toHaveValue("2026-02-01")

  await page.getByRole("tab", { name: "History" }).click()
  await expect(historyRows(page)).toHaveCount(2)
  await expect(historyRows(page).nth(0)).toContainText("Qualify → Won")
  await expect(historyRows(page).nth(0)).toContainText("Tom Reid")
  await expect(historyRows(page).nth(1)).toContainText("— → Qualify")

  await choose(page, "Stage", "Propose")
  await expect(closedDate(page)).toHaveCount(0)
  await expect(historyRows(page)).toHaveCount(3)
  await expect(historyRows(page).nth(0)).toContainText("Won → Propose")
})

test("a User backfills a deal that already closed by creating it in Lost", async ({ page }) => {
  const name = `Old tender ${Date.now()}`
  await page.goto("/")
  await signIn(page, "Grace Patel")
  await createOpportunity(page, name, "Lost")
  await expect(page.getByRole("combobox", { name: "Stage" })).toHaveText("Lost")
  await expect(closedDate(page)).toHaveValue(/^\d{4}-\d{2}-\d{2}$/)

  await page.getByRole("tab", { name: "History" }).click()
  await expect(historyRows(page)).toHaveCount(1)
  await expect(historyRows(page).nth(0)).toContainText("— → Lost")
})

test("seeded closed Opportunities show their Closed Date and Stage History", async ({ page }) => {
  await page.goto("/")
  await signIn(page, "Tom Reid")
  await page.getByRole("banner").getByRole("link", { name: "Opportunities" }).click()
  await page.getByRole("link", { name: "Fenland soil sensors" }).click()
  await expect(closedDate(page)).toHaveValue(daysAgo(32)) // seeded as closed 32 days ago
  await page.getByRole("tab", { name: "History" }).click()
  await expect(historyRows(page)).toHaveCount(6)
  await expect(historyRows(page).nth(0)).toContainText("Negotiate → Won")
})
