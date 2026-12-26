import { expect, test } from "@playwright/test"
import { randomUUID } from "node:crypto"

test("owners can review, cancel and confirm a branch reset", async ({ page, request, baseURL }) => {
  expect(baseURL).toBe("http://127.0.0.1:3210")
  const start = await (await request.get("/api/work")).json()
  expect(start.local).toBe(true)
  const name = "Training branch"
  const created = await request.post("/api/work", {
    headers: { Origin: baseURL! },
    data: {
      action: "create",
      table: "branch",
      branch: start.branch,
      request: randomUUID(),
      values: { name },
    },
  })
  expect(created.ok()).toBe(true)
  const { branch } = await created.json()
  await page.goto("/")
  const select = page.getByLabel("Switch branch")
  await select.selectOption(branch)
  await expect(select).toHaveValue(branch)
  await page.locator("button.profile").click()
  await page.getByRole("button", { name: "Review reset" }).click()
  const panel = page.getByRole("dialog")
  await expect(panel.getByText("RESET " + name, { exact: true })).toBeVisible()
  await panel.getByRole("button", { name: "Cancel" }).click()
  await expect(select).toHaveValue(branch)
  await page.getByRole("button", { name: "Review reset" }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  const reset = panel.getByRole("button", { name: "Reset branch", exact: true })
  await panel.getByRole("checkbox").check()
  await panel.getByRole("textbox").fill("RESET Wrong branch")
  await expect(reset).toBeDisabled()
  await panel.getByRole("textbox").fill("RESET " + name)
  await expect(reset).toBeEnabled()
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  const result = page.waitForResponse(
    (r) => r.url().endsWith("/api/reset") && r.request().method() === "POST",
  )
  await reset.click()
  const response = await result
  expect(response.status()).toBe(200)
  const fresh = await response.json()
  expect(fresh.branch).not.toBe(branch)
  await expect(panel).toHaveCount(0)
  await expect(select).toHaveValue(fresh.branch)
  await expect(page.getByText("Total revenue", { exact: true })).toBeVisible()
  expect((await request.get("/api/work?branch=" + branch)).status()).toBe(403)
  expect((await request.get("/api/work?branch=" + start.branch)).status()).toBe(200)
})
