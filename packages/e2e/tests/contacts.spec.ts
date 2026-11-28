import { expect, type Page, test } from "@playwright/test"
import { signIn } from "./support/session.ts"

const heading = (page: Page) => page.getByRole("heading", { level: 1 })

const openCompany = async (page: Page, name: string) => {
  await page.getByRole("banner").getByRole("link", { name: "Companies" }).click()
  await page.getByRole("link", { name, exact: true }).click()
  await expect(heading(page)).toHaveText(name)
}

const createCompany = async (page: Page, name: string) => {
  await page.getByRole("banner").getByRole("link", { name: "Companies" }).click()
  await page.getByRole("link", { name: "New Company" }).click()
  await page.getByLabel("Name").fill(name)
  await page.getByRole("button", { name: "Create Company" }).click()
  await expect(heading(page)).toHaveText(name)
}

/** From a Company's page: adds a Contact there and lands on the Contact's page. */
const addContact = async (page: Page, fields: { firstName: string; lastName: string; jobTitle?: string }) => {
  await page.getByRole("link", { name: "Add Contact" }).click()
  await page.getByLabel("First name").fill(fields.firstName)
  await page.getByLabel("Last name").fill(fields.lastName)
  if (fields.jobTitle) await page.getByLabel("Job title").fill(fields.jobTitle)
  await page.getByRole("button", { name: "Create Contact" }).click()
  await expect(heading(page)).toHaveText(`${fields.firstName} ${fields.lastName}`)
}

test("a User adds a Contact to a Company, moves them to another Company and deletes them", async ({ page }) => {
  const stamp = Date.now()
  const first = `Old Co ${stamp}`
  const second = `New Co ${stamp}`
  const lastName = `Moved${stamp}`
  await page.goto("/")
  await signIn(page, "Mia Schmidt")
  await createCompany(page, second)
  await createCompany(page, first)

  await addContact(page, { firstName: "Clara", lastName, jobTitle: "Buyer" })
  await expect(page.getByRole("link", { name: first })).toBeVisible()
  await expect(page.getByText("Buyer")).toBeVisible()

  await page.getByRole("link", { name: first }).click()
  await expect(heading(page)).toHaveText(first)
  await expect(page.getByRole("link", { name: `Clara ${lastName}` })).toBeVisible()

  await page.getByRole("link", { name: `Clara ${lastName}` }).click()
  await page.getByRole("button", { name: "Edit" }).click()
  await page.getByLabel("Company").selectOption({ label: second })
  await page.getByRole("button", { name: "Save" }).click()
  await expect(page.getByRole("link", { name: second })).toBeVisible()

  await openCompany(page, first)
  await expect(page.getByText("No Contacts yet.")).toBeVisible()
  await openCompany(page, second)
  await page.getByRole("link", { name: `Clara ${lastName}` }).click()

  page.once("dialog", (dialog) => dialog.accept())
  await page.getByRole("button", { name: "Delete" }).click()
  await expect(heading(page)).toHaveText("Contacts")
  await expect(page.getByRole("link", { name: `Clara ${lastName}` })).toHaveCount(0)
})

test("the Contact list can be searched by name, and shows each Contact's Company", async ({ page }) => {
  await page.goto("/")
  await signIn(page, "Tom Reid")
  await page.getByRole("banner").getByRole("link", { name: "Contacts" }).click()

  await page.getByLabel("Search Contacts").fill("carter")
  const rows = page.getByRole("table").getByRole("row").filter({ has: page.getByRole("link") })
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText("James Carter")
  await expect(rows).toContainText("Bristol Boatworks")
  // Nordlicht's Contacts never show up here.
  await page.getByLabel("Search Contacts").fill("Huber")
  await expect(rows).toHaveCount(0)
})

test("an ordinary User is offered delete only on Contacts they created", async ({ page }) => {
  await page.goto("/")
  await signIn(page, "Tom Reid")
  await openCompany(page, "Bristol Boatworks")
  await page.getByRole("link", { name: "James Carter" }).click() // created by Grace
  await expect(page.getByRole("button", { name: "Edit" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0)

  await openCompany(page, "Dover Freight")
  await page.getByRole("link", { name: "Emma Walsh" }).click() // created by Tom
  await expect(page.getByRole("button", { name: "Delete" })).toBeVisible()
})

test("deleting a Company that still has Contacts is blocked with their count", async ({ page }) => {
  const name = `Blocked Co ${Date.now()}`
  await page.goto("/")
  await signIn(page, "Lukas Weber")
  await createCompany(page, name)
  await addContact(page, { firstName: "Kai", lastName: "Brandt" })
  await page.getByRole("link", { name }).click()
  await addContact(page, { firstName: "Ute", lastName: "Sommer" })
  await page.getByRole("link", { name }).click()

  page.once("dialog", (dialog) => dialog.accept())
  await page.getByRole("button", { name: "Delete" }).click()
  await expect(page.getByText(`${name} can't be deleted while it still has 2 Contacts.`)).toBeVisible()
  await expect(heading(page)).toHaveText(name)
})
