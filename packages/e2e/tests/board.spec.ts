import { expect, type Locator, type Page, test } from "@playwright/test"
import { API_PORT } from "./support/ports.ts"
import { signIn } from "./support/session.ts"

/** The UTC date `days` before today. */
const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

/** Picks an option in the shadcn Select labelled `label`. */
const choose = async (page: Page, label: string, option: string) => {
  await page.getByRole("combobox", { name: label }).click()
  await page.getByRole("option", { name: option, exact: true }).click()
}

/** Creates an Opportunity at Dover Freight in Qualify and returns its id (from the URL). */
const createOpportunity = async (page: Page, name: string) => {
  await page.getByRole("banner").getByRole("link", { name: "Opportunities" }).click()
  await page.getByRole("link", { name: "New Opportunity" }).click()
  await page.getByLabel("Name").fill(name)
  await page.getByLabel("Amount").fill("2500")
  await page.getByLabel("Expected Close Date").fill("2099-03-31")
  await choose(page, "Company", "Dover Freight")
  await choose(page, "Stage", "Qualify")
  await page.getByRole("button", { name: "Create Opportunity" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name)
  return decodeURIComponent(new URL(page.url()).hash.split("/")[2]!)
}

const openBoard = (page: Page) => page.getByRole("banner").getByRole("link", { name: "Board" }).click()
const column = (page: Page, stage: string) => page.getByRole("region", { name: stage, exact: true })
const card = (page: Page, name: string) => page.getByRole("listitem").filter({ hasText: name })
const count = (col: Locator) => col.getByTestId("column-count")
const total = (col: Locator) => col.getByTestId("column-total")
const minorUnits = async (amount: Locator) => Number((await amount.innerText()).replace(/\D/g, ""))

/**
 * dnd-kit's PointerSensor needs real mouse steps; `dragTo` is unreliable with its activation distance.
 * Columns are as tall as the longest one, so the card is dropped level with where it started: with the
 * full demo seed a new card sits low in its column, maybe below the column tops on screen.
 */
const drag = async (page: Page, from: Locator, to: Locator) => {
  await from.scrollIntoViewIfNeeded()
  const a = (await from.boundingBox())!
  const b = (await to.boundingBox())!
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(a.x + a.width / 2 + 10, a.y + a.height / 2, { steps: 5 })
  await page.mouse.move(b.x + b.width / 2, a.y + a.height / 2, { steps: 15 })
  await page.mouse.up()
}

test("the board shows one column per Stage, Open Stages in order, then Won, Lost and Cancelled", async ({ page }) => {
  await page.goto("/")
  await signIn(page, "Tom Reid")
  await openBoard(page)
  await expect(page.getByRole("region").getByRole("heading", { level: 2 })).toHaveText([
    "Qualify",
    "Discover",
    "Demo / Present",
    "Propose",
    "Negotiate",
    "Won",
    "Lost",
    "Cancelled",
  ])

  const mersey = card(page, "Mersey smart meters")
  await expect(column(page, "Negotiate").getByRole("listitem").filter({ hasText: "Mersey smart meters" })).toBeVisible()
  await expect(mersey).toContainText("Mersey Energy")
  await expect(mersey).toContainText("£150,000.00")
  await expect(mersey).toContainText("Tom Reid")
  await expect(mersey).toContainText(daysAgo(37)) // the seed dates it relative to the reset day
  await expect(mersey).toContainText("Overdue")
})

test("dragging a card to Won changes its Stage, the column totals and its History", async ({ page }) => {
  const name = `Board crane ${Date.now()}`
  await page.goto("/")
  await signIn(page, "Tom Reid")
  await createOpportunity(page, name)
  await openBoard(page)

  const won = column(page, "Won")
  await expect(column(page, "Qualify").getByRole("listitem").filter({ hasText: name })).toBeVisible()
  const wonCount = Number(await count(won).innerText())
  const wonTotal = await minorUnits(total(won))

  await drag(page, card(page, name), won)
  await expect(won.getByRole("listitem").filter({ hasText: name })).toBeVisible()
  await expect(count(won)).toHaveText(String(wonCount + 1))
  await expect.poll(() => minorUnits(total(won))).toBe(wonTotal + 250000)

  await page.reload()
  await expect(column(page, "Won").getByRole("listitem").filter({ hasText: name })).toBeVisible()

  await card(page, name).getByRole("link", { name }).click()
  await page.getByRole("tab", { name: "History" }).click()
  const history = page.getByRole("tabpanel", { name: "History" }).getByRole("listitem")
  await expect(history.nth(0)).toContainText("Qualify → Won")
  await expect(history.nth(0)).toContainText("Tom Reid")
})

test("a move the API rejects snaps back and shows an error", async ({ page, request }) => {
  const name = `Board vanishing ${Date.now()}`
  await page.goto("/")
  await signIn(page, "Tom Reid")
  const id = await createOpportunity(page, name)
  await openBoard(page)
  await expect(column(page, "Qualify").getByRole("listitem").filter({ hasText: name })).toBeVisible()

  // Someone else deletes it meanwhile, so the move gets a 404.
  const res = await request.delete(`http://127.0.0.1:${API_PORT}/api/opportunities/${id}`, {
    headers: { "x-user-id": "u-tom" },
  })
  expect(res.status()).toBe(204)

  await drag(page, card(page, name), column(page, "Propose"))
  await expect(page.getByRole("alert")).toContainText(name)
  await expect(column(page, "Propose").getByRole("listitem").filter({ hasText: name })).toHaveCount(0)
})

test("the board has the same Owner filter as the list", async ({ page }) => {
  await page.goto("/")
  await signIn(page, "Tom Reid")
  await openBoard(page)
  await expect(card(page, "Mersey smart meters")).toBeVisible()
  await expect(card(page, "Solent charter platform")).toBeVisible()

  await choose(page, "Filter by Owner", "Grace Patel")
  await expect(card(page, "Mersey smart meters")).toHaveCount(0)
  await expect(card(page, "Solent charter platform")).toBeVisible()
})
