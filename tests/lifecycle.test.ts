import { it, expect, vi } from "vitest"
import { PGlite } from "@electric-sql/pglite"
import { migrations } from "../prisma/local"
import { demoUser, embedded } from "../lib/database"
import { scope } from "../lib/store"
import { setup } from "../lib/setup"
import { mutate } from "../lib/mutate"
import { runRecurring } from "../lib/recurring"
import { expiryRegister } from "../lib/reports"
import { prepareDocument, maxFile } from "../lib/documents"
import sharp from "sharp"
import * as auth from "../lib/auth"
import * as database from "../lib/database"
import { POST as documentPost } from "../app/api/document/route"
import { workspace } from "../lib/workspace"
import type { Query } from "../lib/store"

it("schedules expenses once per branch and due date, then restores a consistent snapshot", async () => {
  const db = new PGlite()
  let branch = ""
  try {
    await db.exec(migrations())
    await embedded(db, async (q) => {
      const store = await setup(q, demoUser, "Test only", "Branch")
      branch = store.m.branch
      const category = (await store.list("expense_categories"))[0].id
      const create = (frequency: string) =>
        mutate(
          store,
          "recurring_expenses",
          "create",
          { name: frequency, day: "2028-01-31", total: "10.50", category, frequency },
          "",
          crypto.randomUUID(),
        )
      const monthly = await create("Monthly")
      await create("Weekly")
      await create("Daily")
      const run = (day: string) => runRecurring(q, store.m.business, branch, day)
      expect(await run("2028-01-30")).toBe(0)
      expect(await run("2028-01-31")).toBe(3)
      expect(await run("2028-01-31")).toBe(0)
      expect(await run("2028-02-07")).toBe(2)
      expect(await run("2028-02-29")).toBe(2)
      await mutate(store, "recurring_expenses", "pause", {}, monthly.id, crypto.randomUUID())
      expect(await run("2028-03-31")).toBe(1)
      await mutate(store, "recurring_expenses", "resume", {}, monthly.id, crypto.randomUUID())
      expect(await run("2028-03-31")).toBe(1)
      expect(await runRecurring(q, crypto.randomUUID(), branch, "2028-04-30")).toBe(0)
      const expenses = await store.list("expenses")
      expect(expenses).toHaveLength(9)
      expect(expenses.every((e) => e.status === "Pending" && e.total === "1050")).toBe(true)
      expect(await store.list("notifications")).toHaveLength(9)
      expect(await store.list("audit_logs", "name='Recurring expense'")).toHaveLength(9)
      await mutate(store, "expenses", "approve", {}, expenses[0].id, crypto.randomUUID())
    })
    const api = vi.spyOn(auth, "admin")
    const who = vi.spyOn(auth, "identity").mockResolvedValue(demoUser)
    const single = vi
      .spyOn(database, "query")
      .mockImplementation((sql, params) => embedded(db, (q) => q(sql, params)))
    const tx = vi
      .spyOn(database, "transaction")
      .mockImplementation(async <T>(fn: (q: Query) => Promise<T>) => embedded(db, fn))
    const upload = vi.fn(async () => ({ error: null }))
    const signed = vi.fn(async () => ({ data: { signedUrl: "https://example.com/test" } }))
    api.mockReturnValue({
      storage: { from: () => ({ upload, createSignedUrl: signed }) },
    } as unknown as ReturnType<typeof auth.admin>)
    try {
      const staff = await embedded(db, async (q) =>
        (await scope(q, demoUser, branch)).add("employees", {
          name: "Test",
          code: "T01",
          salary: "15000",
        }),
      )
      const image = await sharp({ create: { width: 32, height: 32, channels: 3, background: "blue" } })
        .png()
        .toBuffer()
      const send = (f: FormData) =>
        documentPost(new Request("http://localhost/api/document", { method: "POST", body: f }))
      const body = new FormData()
      body.set("branch", branch)
      body.set("id", staff.id)
      body.set("table", "employees")
      body.set("file", new File([new Uint8Array(image)], "proof.png", { type: "image/png" }))
      expect((await send(body)).status).toBe(200)
      body.set("photo", "yes")
      expect((await send(body)).status).toBe(200)
      expect((await send(body)).status).toBe(200)
      expect(upload).toHaveBeenCalledTimes(3)
      const detail = await embedded(db, (q) =>
        workspace(
          q,
          demoUser,
          new URLSearchParams({ branch, view: "Detail", table: "employees", id: staff.id }),
        ),
      )
      if (!("data" in detail) || !detail.data) throw Error("Missing employee details")
      const photos = detail.data.files.filter((f) => f.status === "Profile photo")
      expect(photos).toHaveLength(1)
      expect(detail.data.files).toHaveLength(3)
      expect(detail.data.files[0].path).toBeUndefined()
      const open = new FormData()
      open.set("branch", branch)
      open.set("id", photos[0].id)
      open.set("open", "preview")
      expect((await send(open)).status).toBe(200)
      expect(signed).toHaveBeenCalledWith(expect.stringContaining("/employees/" + staff.id + "/"), 60, {
        download: false,
      })
      who.mockResolvedValue(crypto.randomUUID())
      expect((await send(open)).status).toBe(403)
      expect(signed).toHaveBeenCalledOnce()
    } finally {
      tx.mockRestore()
      single.mockRestore()
      who.mockRestore()
      api.mockRestore()
    }
    const backup = await db.dumpDataDir()
    const restored = new PGlite({ loadDataDir: backup })
    try {
      const inspect = (database: PGlite) =>
        embedded(database, async (q) => {
          const store = await scope(q, demoUser, branch)
          const lines = await store.list("journal_lines")
          expect(lines.length).toBeGreaterThan(0)
          expect(lines.reduce((n, r) => n + BigInt(r.debit) - BigInt(r.credit), 0n)).toBe(0n)
          return { expenses: await store.list("expenses"), audit: await store.list("audit_logs"), lines }
        })
      expect(await inspect(restored)).toEqual(await inspect(db))
      await expect(embedded(restored, (q) => scope(q, crypto.randomUUID(), branch))).rejects.toThrow(
        "No active",
      )
    } finally {
      await restored.close()
    }
  } finally {
    await db.close()
  }
}, 120000)

it("tracks expiry by invoice and excludes returned quantities", () => {
  const data = {
    purchases: [{ id: "p", name: "Milk bill" }],
    purchase_items: ["2026-02-01", "2026-02-10", "2026-02-11", "2026-02-20", ""].map((expiry, i) => ({
      expiry,
      id: String(i),
      product: String(i),
      qty: "200",
      purchase: "p",
      name: "Milk",
      day: "2026-01-01",
    })),
    stock_movements: [
      { purchase: "p", status: "Purchase return", product: "0", qty: "-100" },
      { purchase: "p", status: "Purchase return", product: "3", qty: "-200" },
    ],
  }
  const rows = expiryRegister(data, "2026-02-10")
  expect(rows.map((r) => r.status)).toEqual(["Expired", "Expires today", "Within 7 days", "Returned"])
  expect(rows[0].qty).toBe("100")
})
it("rejects truncated images, spoofed PDFs and oversized files and resizes staff photos", async () => {
  const png = await sharp({ create: { width: 900, height: 900, channels: 3, background: "red" } })
    .png()
    .toBuffer()
  const photo = await prepareDocument(
    new File([new Uint8Array(png)], "face.png", { type: "image/png" }),
    true,
  )
  expect((await sharp(photo).metadata()).width).toBe(640)
  await expect(
    prepareDocument(
      new File([new Uint8Array(png.subarray(0, 10))], "x.png", { type: "image/png" }),
      false,
    ),
  ).rejects.toThrow()
  await expect(
    prepareDocument(new File(["%PDF-bad"], "x.pdf", { type: "application/pdf" }), false),
  ).rejects.toThrow()
  await expect(
    prepareDocument(new File(["%PDF-1.4\n%%EOF"], "x.pdf", { type: "application/pdf" }), true),
  ).rejects.toThrow()
  await expect(prepareDocument(new File([new Uint8Array(maxFile + 1)], "x"), false)).rejects.toThrow()
})
