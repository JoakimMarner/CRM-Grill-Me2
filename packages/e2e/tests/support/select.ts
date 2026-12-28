import type { Page } from "@playwright/test"

// Forms and filters use native selects (the login page keeps the shadcn Select).

const select = (page: Page, label: string) => page.getByRole("combobox", { name: label, exact: true })

/** Picks the option shown as `option` in the select labelled `label`. */
export const choose = async (page: Page, label: string, option: string) => {
  await select(page, label).selectOption({ label: option })
}

/** The selected option of the select labelled `label`, e.g. to check its text. */
export const selectedOption = (page: Page, label: string) => select(page, label).locator("option:checked")
