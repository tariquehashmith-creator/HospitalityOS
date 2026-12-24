import { test, expect } from "@playwright/test"
test("create, pause and resume a recurring expense", async ({ page }) => {
  await page.goto("/")
  await page.getByTitle("Expenses", { exact: true }).click()
  await page.locator("nav").getByText("Recurring Expenses", { exact: true }).click()
  await page.getByRole("button", { name: "Add recurring expense", exact: true }).click()
  const dialog = page.getByRole("dialog")
  const name = "Laundry subscription"
  await dialog.locator("[name=name]").fill(name)
  await dialog.locator("[name=category]").selectOption({ index: 1 })
  await dialog.locator("[name=total]").fill("240")
  await dialog.locator("[name=frequency]").selectOption("Monthly")
  await dialog.getByText("Save recurring expense", { exact: true }).click()
  const row = page.locator("tbody tr").filter({ hasText: name })
  await expect(row).toContainText("Active")
  for (const [action, status] of [
    ["Pause", "Paused"],
    ["Resume", "Active"],
  ]) {
    await row.click()
    await dialog.getByRole("button", { name: action, exact: true }).click()
    await dialog.getByRole("button", { name: "Confirm", exact: true }).click()
    await expect(row).toContainText(status)
  }
  await page.getByTitle("Inventory", { exact: true }).click()
  await page.locator("nav").getByText("Expiry Tracking", { exact: true }).click()
  await expect(page.getByText("Purchase expiry dates", { exact: true })).toBeVisible()
})
