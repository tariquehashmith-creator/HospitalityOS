import { test, expect } from "@playwright/test"
test("owner opens dashboard, posts sale, downloads reports and uses mobile navigation", async ({
  page,
}) => {
  page.on("pageerror", (err) => console.error(err.message))
  page.on("console", (msg) => {
    if (msg.type() === "error") console.error(msg.text().slice(0, 300))
  })
  await page.goto("/")
  await expect(page.getByText("Total revenue", { exact: true })).toBeVisible()
  await page.screenshot({ path: "test-results/dashboard.png" })
  await page.getByText("Quick add").click()
  await page.getByRole("dialog").getByText("Add Sale").click()
  await page.locator("[name=subtotal]").fill("234.56")
  await page.locator("[name=paid]").fill("234.56")
  await page.getByText("Save sale").click()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await page.getByTitle("Restaurant").click()
  await page.getByText("Sales History").click()
  await expect(page.getByText("₹234.56").first()).toBeVisible()
  for (const name of ["Excel", "PDF"]) {
    const download = page.waitForEvent("download", { timeout: 60000 })
    await page.getByRole("button", { name, exact: true }).click()
    expect(await (await download).failure()).toBeNull()
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByLabel("Menu", { exact: true }).click()
  await page.getByTitle("Hotel").click()
  await page.getByText("Room Dashboard").click()
  await expect(page.locator(".roomgrid button")).toHaveCount(12)
  await page.screenshot({ path: "test-results/mobile.png" })
})
