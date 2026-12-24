import { test, expect } from "@playwright/test"
import { io } from "socket.io-client"

test("Socket.IO updates another session and refreshes form options without clearing edits", async ({
  page,
  browser,
  baseURL,
}) => {
  const second = await browser.newContext({ baseURL })
  try {
    const writer = await second.newPage()
    await page.goto("/")
    await writer.goto("/")
    for (const view of [page, writer])
      await expect(view.locator(".syncStatus")).toHaveText("Live updates", { timeout: 40000 })
    await page.getByText("Quick add").click()
    const panel = page.getByRole("dialog")
    await panel.getByText("Add Sale", { exact: true }).click()
    const amount = panel.locator("[name=subtotal]")
    await amount.fill("118.5")
    const box = await panel.boundingBox()
    expect(box?.x).toBeGreaterThan(700)
    expect(box?.y).toBe(0)
    expect(box?.height).toBe(page.viewportSize()!.height)
    expect(box!.x + box!.width).toBe(page.viewportSize()!.width)
    const name = "Live customer " + Date.now()
    await writer.getByTitle("Restaurant", { exact: true }).click()
    await writer.locator("nav").getByText("Sales History", { exact: true }).click()
    await writer.locator(".actions.tools").getByRole("button", { name: "Customer", exact: true }).click()
    await writer.getByRole("dialog").locator("[name=name]").fill(name)
    await writer.getByRole("dialog").locator("[name=mobile]").fill("9000000123")
    await writer.getByRole("button", { name: "Save customer", exact: true }).click()
    await expect(writer.getByRole("dialog")).toHaveCount(0)
    await expect(panel.locator("[name=customer]")).toContainText(name, { timeout: 12000 })
    await expect(amount).toHaveValue("118.5")
    await panel.locator("[name=paid]").fill("118.5")
    await panel.getByRole("button", { name: "Save sale", exact: true }).click()
    await expect(writer.locator("tbody tr").first()).toContainText("₹118.50", { timeout: 12000 })
    await expect(panel).toHaveCount(0)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.keyboard.press("Control+k")
    await expect(panel).toBeVisible()
    expect((await panel.boundingBox())?.width).toBe(390)
    await page.keyboard.press("Escape")
    await expect(panel).toHaveCount(0)
  } finally {
    await second.close()
  }
})

test("Socket.IO denies unverified branch access and ticket replay", async ({ request, baseURL }) => {
  const headers = { origin: baseURL! }
  const bad = await request.post("/api/live", { headers, data: { branch: crypto.randomUUID() } })
  expect(bad.status()).toBe(403)
  const { branch } = await (await request.get("/api/work")).json()
  const res = await request.post("/api/live", { headers, data: { branch } })
  expect(res.status()).toBe(200)
  const { ticket } = await res.json()
  const connect = (auth: object) =>
    new Promise<string>((resolve) => {
      const socket = io(baseURL!, {
        extraHeaders: headers,
        auth,
        forceNew: true,
        reconnection: false,
        transports: ["websocket"],
        timeout: 8000,
      })
      const finish = (status: string) => {
        socket.close()
        resolve(status)
      }
      socket.on("ready", () => finish("ok"))
      socket.on("connect_error", () => finish("denied"))
    })
  expect(await connect({ branch })).toBe("denied")
  expect(await connect({ ticket })).toBe("ok")
  expect(await connect({ ticket })).toBe("denied")
})

test("account forms are wider on desktop and fit a phone", async ({ page }) => {
  await page.goto("/?type=recovery")
  const form = page.locator(".auth form")
  await expect(form).toBeVisible()
  expect((await form.boundingBox())?.width).toBe(560)
  await page.setViewportSize({ width: 390, height: 844 })
  expect((await form.boundingBox())!.width).toBeLessThanOrEqual(390)
})
