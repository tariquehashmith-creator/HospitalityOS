import { test, expect } from "@playwright/test"
import { navigation } from "../lib/spec"
test("owner can open every section and use date and appearance controls", async ({ page }) => {
  test.setTimeout(240000)
  const errors: string[] = []
  page.on("pageerror", (e) => errors.push(e.message))
  await page.goto("/")
  await expect(page.getByText("Total revenue", { exact: true })).toBeVisible()
  await page.getByLabel("Date range").selectOption("This month")
  await page.getByLabel("Switch theme").click()
  await expect(page.locator(".shell")).toHaveClass(/dark/)
  await page.getByLabel("Switch theme").click()
  for (const { name, pages } of navigation) {
    await page.getByTitle(name, { exact: true }).click()
    for (const text of Object.keys(pages)) {
      await page.locator("nav").getByRole("button", { name: text, exact: true }).click()
      if (/^Add /.test(text)) {
        await expect(page.getByRole("dialog")).toBeVisible({ timeout: 5000 })
        await page.keyboard.press("Escape")
      } else {
        await expect(page.locator("h1")).toHaveText(text, { timeout: 5000 })
        if (text === "Financial Reports") {
          for (const option of [
            "Profit and Loss",
            "Balance sheet",
            "Cash flow",
            "Trial balance",
            "General ledger",
            "Monthly performance",
          ]) {
            await page.getByLabel("Report", { exact: true }).selectOption(option)
            await expect(page.locator("tbody")).toBeVisible({ timeout: 5000 })
          }
        }
      }
    }
  }
  expect(errors).toEqual([])
})
test("API rejects cross-origin writes and another branch", async ({ request, baseURL }) => {
  const response = await request.post("/api/work", {
    headers: { origin: "https://wrong.example" },
    data: {},
  })
  expect(response.status()).toBe(403)
  expect(
    (await request.get(baseURL + "/api/work?branch=00000000-0000-4000-8000-000000000002")).status(),
  ).toBe(403)
})
