import { expect, type Page, test } from "@playwright/test"
import { API_PORT } from "./support/ports.ts"
import { selectedOption } from "./support/select.ts"
import { signIn } from "./support/session.ts"

// Runs in Nordlicht (Anna is its Admin) and only touches a Stage it adds
// itself, so the shared Pipeline other specs rely on is left as it was.

const pipelineNames = (page: Page) =>
  page.getByRole("region", { name: "Pipeline" }).getByRole("listitem").getByRole("textbox", { name: /^Name of / })

test("an Admin adds, reorders and removes an Open Stage, reassigning its Opportunities", async ({ page, request }) => {
  const stage = `Pilot ${Date.now()}`
  await page.goto("/")
  await signIn(page, "Anna Berg")
  await page.getByRole("banner").getByRole("link", { name: "Settings" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Settings")

  // Add: it lands after the last Open Stage, before Won.
  const pipeline = page.getByRole("region", { name: "Pipeline" })
  await pipeline.getByLabel("New Stage name").fill(stage)
  await pipeline.getByLabel("New Stage Win Probability").fill("30")
  await pipeline.getByRole("button", { name: "Add Stage" }).click()
  await expect(pipelineNames(page).nth(5)).toHaveValue(stage)
  await expect(pipelineNames(page).nth(4)).toHaveValue("Negotiate")

  // Reorder: move it up, ahead of Negotiate.
  await pipeline.getByRole("button", { name: `Move ${stage} up` }).click()
  await expect(pipelineNames(page).nth(4)).toHaveValue(stage)
  await expect(pipelineNames(page).nth(5)).toHaveValue("Negotiate")

  // Put an Opportunity in it.
  const opportunity = `Stage move ${Date.now()}`
  const stages = await (await request.get(`http://127.0.0.1:${API_PORT}/api/stages`, { headers: { "x-user-id": "u-anna" } })).json()
  const stageId = stages.find((s: { name: string }) => s.name === stage).id
  const created = await request.post(`http://127.0.0.1:${API_PORT}/api/opportunities`, {
    headers: { "x-user-id": "u-lukas" },
    data: { name: opportunity, amount: 500_000, expectedCloseDate: "2099-06-30", stageId, companyId: "co-nl-alpenblick" }
  })
  expect(created.status()).toBe(201)
  await page.reload()

  // Remove: it holds an Opportunity, so a target Stage is required.
  await pipeline.getByRole("button", { name: `Remove ${stage}` }).click()
  await pipeline.getByLabel("Move its Opportunities to").selectOption({ label: "Propose" })
  await pipeline.getByRole("button", { name: "Confirm removal" }).click()
  await expect(pipelineNames(page)).toHaveCount(8)
  await expect(pipeline.getByRole("textbox", { name: `Name of ${stage}` })).toHaveCount(0)

  // The Opportunity moved to Propose, and its History says the Admin moved it.
  await page.getByRole("banner").getByRole("link", { name: "Opportunities" }).click()
  await page.getByRole("link", { name: opportunity }).click()
  await expect(selectedOption(page, "Stage")).toHaveText("Propose")
  await page.getByRole("tab", { name: "History" }).click()
  const latest = page.getByRole("tabpanel", { name: "History" }).getByRole("listitem").first()
  await expect(latest).toContainText(`${stage} → Propose`)
  await expect(latest).toContainText("Anna Berg")
})

test("an Admin is warned that changing the currency relabels Amounts without converting them", async ({ page }) => {
  await page.goto("/")
  await signIn(page, "Anna Berg")
  await page.getByRole("banner").getByRole("link", { name: "Settings" }).click()
  const workspace = page.getByRole("region", { name: "Workspace" })
  await expect(workspace.getByLabel("Currency")).toHaveValue("EUR")
  await expect(workspace.getByRole("alert")).toHaveCount(0)
  await workspace.getByLabel("Currency").selectOption("USD")
  await expect(workspace.getByRole("alert")).toContainText("not converted")
})

test("an ordinary User sees no settings area", async ({ page }) => {
  await page.goto("/")
  await signIn(page, "Tom Reid")
  await expect(page.getByRole("banner").getByRole("link", { name: "Opportunities" })).toBeVisible()
  await expect(page.getByRole("banner").getByRole("link", { name: "Settings" })).toHaveCount(0)

  await page.goto("/#/settings")
  await expect(page.getByRole("heading", { name: "Settings" })).toHaveCount(0)
  await expect(page.getByRole("region", { name: "Pipeline" })).toHaveCount(0)
  await expect(page.getByRole("region", { name: "Workspace" })).toHaveCount(0)
})
