import { expect, type Page, test } from "@playwright/test"
import { signIn } from "./support/session.ts"

const heading = (page: Page) => page.getByRole("heading", { level: 1 })
const linkedContacts = (page: Page) => page.getByRole("region", { name: "Contacts" })

/** Picks an option in the shadcn Select labelled `label`. */
const choose = async (page: Page, label: string, option: string) => {
  await page.getByRole("combobox", { name: label }).click()
  await page.getByRole("option", { name: option, exact: true }).click()
}

const createCompany = async (page: Page, name: string) => {
  await page.getByRole("banner").getByRole("link", { name: "Companies" }).click()
  await page.getByRole("link", { name: "New Company" }).click()
  await page.getByLabel("Name").fill(name)
  await page.getByRole("button", { name: "Create Company" }).click()
  await expect(heading(page)).toHaveText(name)
}

/** From a Company's page: adds a Contact there and lands on the Contact's page. */
const addContact = async (page: Page, firstName: string, lastName: string) => {
  await page.getByRole("link", { name: "Add Contact" }).click()
  await page.getByLabel("First name").fill(firstName)
  await page.getByLabel("Last name").fill(lastName)
  await page.getByRole("button", { name: "Create Contact" }).click()
  await expect(heading(page)).toHaveText(`${firstName} ${lastName}`)
}

const createOpportunity = async (page: Page, name: string, company: string) => {
  await page.getByRole("banner").getByRole("link", { name: "Opportunities" }).click()
  await page.getByRole("link", { name: "New Opportunity" }).click()
  await page.getByLabel("Name").fill(name)
  await page.getByLabel("Amount").fill("2500")
  await page.getByLabel("Expected Close Date").fill("2099-03-31")
  await choose(page, "Company", company)
  await choose(page, "Stage", "Qualify")
  await page.getByRole("button", { name: "Create Opportunity" }).click()
  await expect(heading(page)).toHaveText(name)
}

/** On an Opportunity's page: links a Contact of its Company with a Contact Role. */
const linkContact = async (page: Page, contact: string, role?: string) => {
  await linkedContacts(page).getByLabel("Contact to link").selectOption({ label: contact })
  if (role) await linkedContacts(page).getByLabel("Contact Role", { exact: true }).selectOption({ label: role })
  await linkedContacts(page).getByRole("button", { name: "Link" }).click()
}

test("a User creates a Company, adds a Contact, creates an Opportunity and links the Contact with a Contact Role", async ({ page }) => {
  const stamp = Date.now()
  const company = `Quayside Cranes ${stamp}`
  const lastName = `Linked${stamp}`
  const contact = `Ava ${lastName}`
  const opportunity = `Crane telemetry ${stamp}`
  await page.goto("/")
  await signIn(page, "Grace Patel")
  await createCompany(page, company)
  await addContact(page, "Ava", lastName)
  await createOpportunity(page, opportunity, company)

  await expect(linkedContacts(page).getByText("No Contacts linked yet.")).toBeVisible()
  await linkContact(page, contact) // defaults to Stakeholder
  const roleOf = linkedContacts(page).getByLabel(`Contact Role for ${contact}`)
  await expect(roleOf).toHaveValue(/stakeholder$/)
  await roleOf.selectOption({ label: "Champion" })
  await expect(roleOf).toHaveValue(/champion$/)

  await page.reload()
  await expect(linkedContacts(page).getByLabel(`Contact Role for ${contact}`)).toHaveValue(/champion$/)
  await linkedContacts(page).getByRole("link", { name: contact }).click()
  await expect(heading(page)).toHaveText(contact)
  const contactOpportunities = page.getByRole("region", { name: "Opportunities" })
  await expect(contactOpportunities.getByRole("listitem")).toHaveText([`${opportunity} · Champion`])

  await contactOpportunities.getByRole("link", { name: opportunity }).click()
  await linkedContacts(page).getByRole("button", { name: `Unlink ${contact}` }).click()
  await expect(linkedContacts(page).getByText("No Contacts linked yet.")).toBeVisible()
})

test("changing an Opportunity's Company warns which Contacts will be unlinked, then unlinks them", async ({ page }) => {
  const stamp = Date.now()
  const oldCompany = `Old Wharf ${stamp}`
  const newCompany = `New Wharf ${stamp}`
  const contact = `Noah Moved${stamp}`
  const opportunity = `Wharf lighting ${stamp}`
  await page.goto("/")
  await signIn(page, "Tom Reid")
  await createCompany(page, newCompany)
  await createCompany(page, oldCompany)
  await addContact(page, "Noah", `Moved${stamp}`)
  await createOpportunity(page, opportunity, oldCompany)
  await linkContact(page, contact, "Economic Buyer")
  await expect(linkedContacts(page).getByLabel(`Contact Role for ${contact}`)).toHaveValue(/economic-buyer$/)

  await page.getByRole("button", { name: "Edit" }).click()
  await expect(page.getByRole("alert")).toHaveCount(0)
  await choose(page, "Company", newCompany)
  await expect(page.getByRole("alert")).toContainText(`will unlink ${contact}`)
  await choose(page, "Company", oldCompany)
  await expect(page.getByRole("alert")).toHaveCount(0) // back where it was: nothing to unlink
  await choose(page, "Company", newCompany)
  await page.getByRole("button", { name: "Save" }).click()

  await expect(heading(page)).toHaveText(opportunity)
  await expect(page.getByRole("link", { name: newCompany })).toBeVisible()
  await expect(linkedContacts(page).getByText("No Contacts linked yet.")).toBeVisible()
})
