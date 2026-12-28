import { expect, type Page } from "@playwright/test"

/** Signs in from the login page as the seeded User with this name. */
export const signIn = async (page: Page, userName: string) => {
  await page.getByRole("combobox", { name: "Sign in as" }).click()
  await page.getByRole("option", { name: new RegExp(`^${userName}\\b`) }).click()
  await page.getByRole("button", { name: "Sign in" }).click()
  await expect(page.getByRole("banner").getByTestId("user-name")).toHaveText(userName)
}
