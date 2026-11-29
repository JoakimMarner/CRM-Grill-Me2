import { expect, type Page, test } from "@playwright/test"
import { signIn } from "./support/session.ts"

const heading = (page: Page) => page.getByRole("heading", { level: 1 })

/** Today's date as the Notes timeline shows it (the browser's local date). */
const today = () => {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** On a record's page: adds a Note and returns its entry, the newest in the timeline. */
const addNote = async (page: Page, text: string) => {
  const notes = page.getByRole("region", { name: "Notes" })
  await notes.getByLabel("New Note").fill(text)
  await notes.getByRole("button", { name: "Add Note" }).click()
  const newest = notes.getByRole("listitem").first()
  await expect(newest).toContainText(text)
  return newest
}

test("a User adds Notes that show author and date and can't be edited or deleted", async ({ page }) => {
  const stamp = Date.now()
  await page.goto("/")
  await signIn(page, "Tom Reid")

  // On a Company: the seeded Note is there, the new one goes on top.
  await page.getByRole("banner").getByRole("link", { name: "Companies" }).click()
  await page.getByRole("link", { name: "Dover Freight", exact: true }).click()
  await expect(heading(page)).toHaveText("Dover Freight")
  const notes = page.getByRole("region", { name: "Notes" })
  await expect(notes.getByRole("listitem")).toContainText(["Moving to a new depot in Q2"])

  const note = await addNote(page, `Depot visit booked ${stamp}`)
  await expect(note).toContainText("Tom Reid")
  await expect(note).toContainText(today())
  await expect(notes.getByRole("listitem").last()).toContainText("Moving to a new depot in Q2")

  // No edit or delete option anywhere in the timeline.
  await expect(notes.getByRole("button", { name: /edit|delete|remove/i })).toHaveCount(0)
  await expect(notes.getByRole("link", { name: /edit|delete|remove/i })).toHaveCount(0)
  await expect(notes.getByRole("textbox")).toHaveCount(1) // only the New Note field

  // The Note is stored: still there after a reload.
  await page.reload()
  await expect(notes.getByRole("listitem").first()).toContainText(`Depot visit booked ${stamp}`)

  // A Contact and an Opportunity have the same timeline.
  await page.getByRole("link", { name: "Emma Walsh" }).click()
  await expect(heading(page)).toHaveText("Emma Walsh")
  await expect(await addNote(page, `Emma called back ${stamp}`)).toContainText("Tom Reid")

  await page.getByRole("banner").getByRole("link", { name: "Opportunities" }).click()
  await page.getByRole("link", { name: "Mersey smart meters" }).click()
  await expect(heading(page)).toHaveText("Mersey smart meters")
  await expect(notes.getByRole("listitem")).toHaveCount(2)
  const dealNote = await addNote(page, `References sent ${stamp}`)
  await expect(dealNote).toContainText(today())
  await expect(notes.getByRole("listitem")).toHaveCount(3)
  await expect(notes.getByRole("button", { name: /edit|delete|remove/i })).toHaveCount(0)
})
