import { expect, test } from "@playwright/test"
import { signIn } from "./support/session.ts"

test("signing in lands in the User's own Workspace", async ({ page }) => {
  await page.goto("/")
  await signIn(page, "Tom Reid")

  const header = page.getByRole("banner")
  await expect(header.getByTestId("workspace-name")).toHaveText("Harbour & Pine Ltd")
  await expect(header.getByTestId("user-name")).toHaveText("Tom Reid")
})

test("signing out returns to the login, ready to sign in to another Workspace", async ({ page }) => {
  await page.goto("/")
  await signIn(page, "Tom Reid")
  await page.getByRole("button", { name: "Sign out" }).click()

  await signIn(page, "Anna Berg")
  await expect(page.getByRole("banner").getByTestId("workspace-name")).toHaveText("Nordlicht GmbH")
})
