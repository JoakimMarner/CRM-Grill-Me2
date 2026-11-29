import { expect, type Page, test } from "@playwright/test"
import { RESTART_TIMEOUT_MS, restartApi } from "./support/api.ts"
import { signIn } from "./support/session.ts"

const companyRows = (page: Page) => page.getByRole("table").getByRole("row").filter({ has: page.getByRole("link") })

const openCompany = async (page: Page, name: string) => {
  await page.getByRole("link", { name, exact: true }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name)
}

const createCompany = async (page: Page, fields: { name: string; industry?: string; city?: string }) => {
  await page.getByRole("link", { name: "New Company" }).click()
  await page.getByLabel("Name").fill(fields.name)
  if (fields.industry) await page.getByLabel("Industry").fill(fields.industry)
  if (fields.city) await page.getByLabel("City").fill(fields.city)
  await page.getByRole("button", { name: "Create Company" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(fields.name)
}

// e2e flow 1
test("each Workspace sees only its own Companies", async ({ page }) => {
  await page.goto("/")
  await signIn(page, "Tom Reid")
  await expect(page.getByRole("link", { name: "Bristol Boatworks" })).toBeVisible()
  await expect(page.getByRole("link", { name: "Alpenblick Hotels" })).toHaveCount(0)

  await page.getByRole("button", { name: "Sign out" }).click()
  await signIn(page, "Anna Berg")
  await expect(page.getByRole("link", { name: "Alpenblick Hotels" })).toBeVisible()
  await expect(page.getByRole("link", { name: "Bristol Boatworks" })).toHaveCount(0)
  await expect(page.getByRole("link", { name: "Dover Freight" })).toHaveCount(0)
})

test("the Company list can be searched by name and sorted", async ({ page }) => {
  await page.goto("/")
  await signIn(page, "Grace Patel")

  await expect(companyRows(page).first()).toContainText("Bristol Boatworks") // name A-Z by default
  await page.getByRole("button", { name: "Name" }).click()
  await expect(companyRows(page).first()).toContainText("Solent Yachts") // now Z-A

  await page.getByLabel("Search Companies").fill("YACHT")
  await expect(companyRows(page)).toHaveCount(1)
  await expect(companyRows(page)).toContainText("Solent Yachts")
})

// e2e flow 5 (delete half)
test("an ordinary User is offered delete only on Companies they created", async ({ page }) => {
  await page.goto("/")
  await signIn(page, "Tom Reid")

  await openCompany(page, "Bristol Boatworks") // created by Grace
  await expect(page.getByText("Created by Grace Patel")).toBeVisible()
  await expect(page.getByRole("button", { name: "Edit" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0)

  await page.getByRole("link", { name: "Companies" }).click()
  await openCompany(page, "Dover Freight") // created by Tom
  await expect(page.getByRole("button", { name: "Delete" })).toBeVisible()
})

test("a User creates, edits and deletes a Company", async ({ page }) => {
  const name = `Edit Test ${Date.now()}`
  await page.goto("/")
  await signIn(page, "Mia Schmidt")
  await createCompany(page, { name, industry: "Textiles" })
  await expect(page.getByText("Textiles")).toBeVisible()

  await page.getByRole("button", { name: "Edit" }).click()
  await page.getByLabel("Industry").fill("")
  await page.getByLabel("City").fill("Leipzig")
  await page.getByRole("button", { name: "Save" }).click()
  await expect(page.getByText("Leipzig")).toBeVisible()
  await expect(page.getByText("Textiles")).toHaveCount(0)

  page.once("dialog", (dialog) => dialog.accept())
  await page.getByRole("button", { name: "Delete" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Companies")
  await expect(page.getByRole("link", { name })).toHaveCount(0)
})

// e2e flow 7
test("a created Company survives an API restart", async ({ page, request }) => {
  test.setTimeout(RESTART_TIMEOUT_MS + 30_000)
  const name = `Restart Test ${Date.now()}`
  await page.goto("/")
  await signIn(page, "Lukas Weber")
  await createCompany(page, { name, city: "Kiel" })

  await restartApi(request)
  await page.reload()

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name)
  await expect(page.getByText("Kiel")).toBeVisible()
  await page.getByRole("link", { name: "Companies" }).click()
  await expect(page.getByRole("link", { name })).toBeVisible()
})
