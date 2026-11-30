import { expect, test } from "@playwright/test"
import { API_PORT } from "./support/ports.ts"
import { signIn } from "./support/session.ts"

// Runs in Nordlicht (Anna is its Admin) and only deactivates a Contact Role it
// adds itself, so the seeded roles other specs pick stay active.

const API = `http://127.0.0.1:${API_PORT}/api`

test("an Admin adds, renames and deactivates a Contact Role; links keep it marked (inactive)", async ({ page, request }) => {
  const suffix = Date.now()
  const added = `Sponsor ${suffix}`
  const renamed = `Patron ${suffix}`
  await page.goto("/")
  await signIn(page, "Anna Berg")
  await page.getByRole("banner").getByRole("link", { name: "Settings" }).click()
  const section = page.getByRole("region", { name: "Contact Roles" })

  // Add, then rename.
  await section.getByLabel("New Contact Role name").fill(added)
  await section.getByRole("button", { name: "Add Contact Role" }).click()
  await expect(section.getByRole("textbox", { name: `Name of ${added}` })).toBeVisible()
  await section.getByRole("textbox", { name: `Name of ${added}` }).fill(renamed)
  await section.getByRole("button", { name: `Save ${added}` }).click()
  await expect(section.getByRole("textbox", { name: `Name of ${renamed}` })).toHaveValue(renamed)

  // Names are unique; Stakeholder can't be deactivated.
  await section.getByLabel("New Contact Role name").fill("champion")
  await section.getByRole("button", { name: "Add Contact Role" }).click()
  await expect(section).toContainText('already called "champion"')
  await expect(section.getByRole("button", { name: "Deactivate Stakeholder" })).toHaveCount(0)

  // Link Katrin Huber in that role on a new Opportunity at Alpenblick Hotels.
  const roles = await (await request.get(`${API}/contact-roles`, { headers: { "x-user-id": "u-anna" } })).json()
  const roleId = roles.find((r: { name: string }) => r.name === renamed).id
  const opportunity = await request.post(`${API}/opportunities`, {
    headers: { "x-user-id": "u-lukas" },
    data: {
      name: `Role check ${suffix}`,
      amount: 100_000,
      expectedCloseDate: "2099-06-30",
      stageId: "st-ws-nordlicht-qualify",
      companyId: "co-nl-alpenblick"
    }
  })
  expect(opportunity.status()).toBe(201)
  const opportunityId = (await opportunity.json()).id
  const linked = await request.post(`${API}/opportunities/${opportunityId}/contacts`, {
    headers: { "x-user-id": "u-lukas" },
    data: { contactId: "ct-nl-katrin-huber", contactRoleId: roleId }
  })
  expect(linked.status()).toBe(201)

  // Deactivate it.
  await section.getByRole("button", { name: `Deactivate ${renamed}` }).click()
  await expect(section.getByRole("button", { name: `Reactivate ${renamed}` })).toBeVisible()

  // The link keeps it, marked (inactive); the picker for new links no longer offers it.
  await page.goto(`/#/opportunities/${opportunityId}`)
  const contacts = page.getByRole("region", { name: "Contacts" })
  const katrinsRole = contacts.getByLabel("Contact Role for Katrin Huber")
  await expect(katrinsRole.locator("option:checked")).toHaveText(`${renamed} (inactive)`)
  await expect(contacts.getByLabel("Contact Role", { exact: true }).locator("option", { hasText: renamed })).toHaveCount(0)
  await expect(contacts.getByLabel("Contact Role", { exact: true }).locator("option", { hasText: "Champion" })).toHaveCount(1)

  // Changing the role moves it off the Inactive one for good.
  await katrinsRole.selectOption({ label: "Champion" })
  await expect(katrinsRole.locator("option:checked")).toHaveText("Champion")
  await expect(katrinsRole.locator("option", { hasText: renamed })).toHaveCount(0)

  // Reactivated, it can be chosen again.
  await page.getByRole("banner").getByRole("link", { name: "Settings" }).click()
  await section.getByRole("button", { name: `Reactivate ${renamed}` }).click()
  await expect(section.getByRole("button", { name: `Deactivate ${renamed}` })).toBeVisible()
  await page.goto(`/#/opportunities/${opportunityId}`)
  await katrinsRole.selectOption({ label: renamed })
  await expect(katrinsRole.locator("option:checked")).toHaveText(renamed)
})

test("a Contact's page marks a link's Inactive Contact Role", async ({ page, request }) => {
  const suffix = Date.now()
  const role = `Retired ${suffix}`
  const headers = { "x-user-id": "u-anna" }
  const created = await request.post(`${API}/contact-roles`, { headers, data: { name: role } })
  expect(created.status()).toBe(201)
  const roleId = (await created.json()).id
  const opportunity = await request.post(`${API}/opportunities`, {
    headers,
    data: {
      name: `Inactive link ${suffix}`,
      amount: 100_000,
      expectedCloseDate: "2099-06-30",
      stageId: "st-ws-nordlicht-qualify",
      companyId: "co-nl-alpenblick"
    }
  })
  const opportunityId = (await opportunity.json()).id
  const linked = await request.post(`${API}/opportunities/${opportunityId}/contacts`, {
    headers,
    data: { contactId: "ct-nl-florian-maier", contactRoleId: roleId }
  })
  expect(linked.status()).toBe(201)
  const off = await request.put(`${API}/contact-roles/${roleId}/active`, { headers, data: { active: false } })
  expect(off.status()).toBe(200)

  await page.goto("/")
  await signIn(page, "Lukas Weber")
  await page.goto("/#/contacts/ct-nl-florian-maier")
  await expect(
    page.getByRole("region", { name: "Opportunities" }).getByRole("listitem").filter({ hasText: `Inactive link ${suffix}` })
  ).toContainText(`${role} (inactive)`)
})
