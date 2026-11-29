import { expect, type Page, test } from "@playwright/test"
import { API_PORT } from "./support/ports.ts"
import { signIn } from "./support/session.ts"

const opportunityRows = (page: Page) =>
  page.getByRole("table").getByRole("row").filter({ has: page.getByRole("link") })

/** Picks an option in the shadcn Select labelled `label`. */
const choose = async (page: Page, label: string, option: string) => {
  await page.getByRole("combobox", { name: label }).click()
  await page.getByRole("option", { name: option, exact: true }).click()
}

const goToOpportunities = async (page: Page) => {
  await page.getByRole("banner").getByRole("link", { name: "Opportunities" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Opportunities")
}

test("a User creates an Overdue Opportunity for a Company, owned by a colleague", async ({ page }) => {
  const name = `Crane hire ${Date.now()}`
  await page.goto("/")
  await signIn(page, "Grace Patel")
  await goToOpportunities(page)

  await page.getByRole("link", { name: "New Opportunity" }).click()
  await page.getByLabel("Name").fill(name)
  await page.getByLabel("Amount").fill("1234.5")
  await page.getByLabel("Expected Close Date").fill("2000-01-15")
  await choose(page, "Company", "Dover Freight")
  await choose(page, "Stage", "Discover")
  await expect(page.getByRole("combobox", { name: "Owner" })).toHaveText("Grace Patel") // defaults to me
  await choose(page, "Owner", "Tom Reid")
  await page.getByRole("button", { name: "Create Opportunity" }).click()

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name)
  await expect(page.getByText("£1,234.50")).toBeVisible()
  await expect(page.getByText("Tom Reid")).toBeVisible()
  await expect(page.getByRole("combobox", { name: "Stage" })).toHaveText("Discover")
  await expect(page.getByText("Overdue")).toBeVisible()

  await goToOpportunities(page)
  await page.getByLabel("Search Opportunities").fill(name)
  await expect(opportunityRows(page)).toHaveCount(1)
  await expect(opportunityRows(page)).toContainText("Overdue")
  await expect(opportunityRows(page)).toContainText("Dover Freight")

  await page.getByRole("banner").getByRole("link", { name: "Companies" }).click()
  await page.getByRole("link", { name: "Dover Freight", exact: true }).click()
  await expect(page.getByRole("region", { name: "Opportunities" }).getByRole("link", { name })).toBeVisible()
})

test("a User moves an Opportunity to another Company and Owner; it shows on the new Company", async ({ page }) => {
  const name = `Grain silo ${Date.now()}`
  await page.goto("/")
  await signIn(page, "Tom Reid")
  await goToOpportunities(page)
  await page.getByRole("link", { name: "New Opportunity" }).click()
  await page.getByLabel("Name").fill(name)
  await page.getByLabel("Amount").fill("500")
  await page.getByLabel("Expected Close Date").fill("2099-06-30")
  await choose(page, "Company", "Dover Freight")
  await choose(page, "Stage", "Qualify")
  await page.getByRole("button", { name: "Create Opportunity" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name)
  await expect(page.getByText("Overdue")).toHaveCount(0)

  await page.getByRole("button", { name: "Edit" }).click()
  await choose(page, "Company", "Fenland Farms")
  await choose(page, "Owner", "Oliver Hughes")
  await page.getByRole("button", { name: "Save" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name)
  await expect(page.getByText("Oliver Hughes")).toBeVisible()

  await page.getByRole("link", { name: "Fenland Farms" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fenland Farms")
  await expect(page.getByRole("region", { name: "Opportunities" }).getByRole("link", { name })).toBeVisible()
})

test("the Opportunity list filters by Owner and Stage, and sorts by Amount", async ({ page }) => {
  await page.goto("/")
  await signIn(page, "Oliver Hughes")
  await goToOpportunities(page)

  await page.getByRole("button", { name: "Amount" }).click()
  await page.getByRole("button", { name: "Amount" }).click() // largest first
  await expect(opportunityRows(page).first()).toContainText("Mersey smart meters")
  await expect(opportunityRows(page).first()).toContainText("£150,000.00")
  await expect(opportunityRows(page).first()).toContainText("Overdue") // seeded with a close date 37 days ago

  await choose(page, "Filter by Owner", "Grace Patel")
  for (const row of await opportunityRows(page).all()) await expect(row).toContainText("Grace Patel")
  await choose(page, "Filter by Stage", "Negotiate")
  await expect(opportunityRows(page)).toHaveCount(1)
  await expect(opportunityRows(page)).toContainText("Solent charter platform")
})

test.describe("in a time zone where the local date is a day ahead of UTC", () => {
  test.use({ timezoneId: "Pacific/Kiritimati" }) // UTC+14

  test("Overdue uses the UTC calendar date, like the API", async ({ page, request }) => {
    // 20:00 UTC on 15 June is already 16 June in Kiritimati.
    await page.clock.setFixedTime(new Date("2030-06-15T20:00:00Z"))
    const tag = Date.now()
    const create = async (name: string, expectedCloseDate: string) => {
      const res = await request.post(`http://127.0.0.1:${API_PORT}/api/opportunities`, {
        headers: { "x-user-id": "u-tom" },
        data: { name, amount: 100, expectedCloseDate, stageId: "st-ws-harbour-qualify", companyId: "co-hp-dover-freight" }
      })
      expect(res.status()).toBe(201)
    }
    await create(`Due today UTC ${tag}`, "2030-06-15")
    await create(`Due yesterday UTC ${tag}`, "2030-06-14")

    await page.goto("/")
    await signIn(page, "Tom Reid")
    await goToOpportunities(page)
    await page.getByLabel("Search Opportunities").fill(String(tag))
    await expect(opportunityRows(page)).toHaveCount(2)
    await expect(opportunityRows(page).filter({ hasText: "Due yesterday UTC" })).toContainText("Overdue")
    await expect(opportunityRows(page).filter({ hasText: "Due today UTC" })).not.toContainText("Overdue")
  })
})

test("delete is offered only to the Creator, and removes the Opportunity", async ({ page }) => {
  const name = `Delete me ${Date.now()}`
  await page.goto("/")
  await signIn(page, "Lukas Weber")
  await goToOpportunities(page)
  await expect(opportunityRows(page).first()).toContainText("€") // Nordlicht's currency

  // Seeded by Mia: Lukas may edit it but not delete it.
  await page.getByRole("link", { name: "Elbtal grid monitoring" }).click()
  await expect(page.getByRole("button", { name: "Edit" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0)

  await goToOpportunities(page)
  await page.getByRole("link", { name: "New Opportunity" }).click()
  await page.getByLabel("Name").fill(name)
  await page.getByLabel("Amount").fill("10")
  await page.getByLabel("Expected Close Date").fill("2099-01-01")
  await choose(page, "Company", "Isar Software")
  await choose(page, "Stage", "Propose")
  await page.getByRole("button", { name: "Create Opportunity" }).click()
  await expect(page.getByText("€10.00")).toBeVisible()

  page.once("dialog", (dialog) => dialog.accept())
  await page.getByRole("button", { name: "Delete" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Opportunities")
  await expect(page.getByRole("link", { name })).toHaveCount(0)
})
