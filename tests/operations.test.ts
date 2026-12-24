import { it, expect, beforeAll, afterAll } from "vitest"
import { PGlite } from "@electric-sql/pglite"
import { migrations } from "../prisma/local"
import { embedded, demoUser } from "../lib/database"
import { setup } from "../lib/setup"
import { scope, type Table, type Row } from "../lib/store"
import { workspace } from "../lib/workspace"
import { mutate } from "../lib/mutate"
import { amount, sum } from "../lib/finance"
import { today } from "../lib/spec"
import { stats, statement, inventory, range } from "../lib/reports"
import { calculate } from "../lib/payroll"
const day = today(),
  tomorrow = new Date(Date.parse(day) + 86400000).toISOString().slice(0, 10)
let db: PGlite, branch: string
beforeAll(async () => {
  db = new PGlite()
  await db.exec(migrations())
  branch = await embedded(db, async (q) => (await setup(q, demoUser, "Tests", "Central")).m.branch)
}, 120000)
afterAll(async () => {
  await db.close()
})
const write = (t: Table, values: Row, action = "create", id = "", key: string = crypto.randomUUID()) =>
  embedded(db, async (q) => mutate(await scope(q, demoUser, branch, true), t, action, values, id, key))
const list = (t: Table) => embedded(db, async (q) => (await scope(q, demoUser, branch)).list(t))
const data = async () => ({
  accounts: await list("accounts"),
  journal_lines: await list("journal_lines"),
})
const daily = async () => stats(await data(), [day, day])[0]
it("rejects invalid precision and preserves paise", () => {
  expect(amount("90000000000.01")).toEqual(9000000000001n)
  expect(() => amount("0.003")).toThrow()
  expect(() => amount("-1")).toThrow()
})
it("validates split receipts, refunds and retries", async () => {
  const customer = await write("customers", {
    name: "Sana",
    email: "test@example.com",
    mobile: "1234567890",
  })
  const key = crypto.randomUUID()
  const values = {
    customer: customer.id,
    day,
    subtotal: "100",
    discount: "10",
    tax: "4.50",
    paid: "30",
    split: "20",
    method: "Cash",
    second: "UPI",
    channel: "Delivery",
  }
  const sale = await write("sales", values, "create", "", key)
  expect(sale.total).toBe("9450")
  expect(sale.paid).toBe("5000")
  expect((await daily()).restaurant).toBe(9000n)
  await expect(write("sales", values, "create", "", key)).rejects.toThrow("Already submitted")
  await expect(write("sales", { ...values, channel: "Consolidated" })).rejects.toThrow("individual")
  await write("sales", { day, total: "44.50", method: "Cash" }, "pay", sale.id)
  await write("sales", { day, total: "9.45", method: "Cash" }, "refund", sale.id)
  expect((await daily()).restaurant).toBe(8100n)
})
it("posts expenses only once, on approval, with separate settlements and reversal", async () => {
  const category = (await list("expense_categories"))[0].id
  const r = await write("expenses", {
    name: "Water",
    category,
    day,
    total: "21",
    paid: "10",
    method: "Cash",
  })
  expect((await daily()).expenses).toBe(0n)
  await write("expenses", {}, "approve", r.id)
  await write("expenses", { day, total: "11", method: "UPI" }, "pay", r.id)
  expect((await daily()).expenses).toBe(2100n)
  await write("expenses", {}, "cancel", r.id)
  expect((await daily()).expenses).toBe(0n)
})
it("serializes competing bookings and separates deposits, advances and transferred meals", async () => {
  const room_type = (await write("room_types", { name: "Suite" })).id
  const room = (
    await write("rooms", {
      name: "101",
      capacity: "2",
      room_type,
      rate: "850",
      bed: "0",
      status: "Available",
    })
  ).id
  const guest = (await write("guests", { name: "Sana", mobile: "1234567890" })).id
  const book = () =>
    write("reservations", {
      room,
      guest,
      arrival: day,
      departure: tomorrow,
      adults: "2",
      children: "0",
      paid: "100",
      method: "Cash",
      deposit: "200",
      extra: "0",
      bed: "0",
    })
  const result = await Promise.allSettled([book(), book()])
  if (result[0].status === "rejected" && result[1].status === "rejected") throw result[0].reason
  expect(result.filter((r) => r.status === "fulfilled")).toHaveLength(1)
  const b = (await list("reservations"))[0]
  expect((await daily()).rooms).toBe(0n)
  await write("reservations", {}, "checkin", b.id)
  await write("sales", {
    booking: b.id,
    day,
    subtotal: "100",
    discount: "0",
    paid: "0",
    split: "0",
    method: "Cash",
    second: "UPI",
    channel: "Room account",
  })
  const before = await daily()
  const r = await write("reservations", {}, "checkout", b.id)
  expect(r.total).toBe("95000")
  expect((await daily()).revenue - before.revenue).toBe(85000n)
  expect((await list("rooms"))[0].status).toBe("Cleaning")
})
it("calculates monthly, daily, overtime, leave, and half-day earnings", () => {
  const rows: Row[] = [
    { status: "Paid leave", overtime: "150" },
    { status: "Half day" },
    { status: "Unpaid leave" },
  ]
  const e = { salary: "3000000", wage: "75000", overtime_rate: "10000" }
  expect(calculate(e, rows, { period: "2026-04-01" }, "Calendar days").total).toBe("2865000")
  expect(
    calculate({ ...e, employment: "Daily wage" }, rows, { period: "2026-04-01" }, "Calendar days")
      .earned,
  ).toBe("112500")
})
it("recovers advances once, locks payroll and posts partial payments", async () => {
  const department = (await list("departments"))[0].id
  const employee = (
    await write("employees", {
      name: "Chef",
      code: "1",
      mobile: "1234567890",
      department,
      designation: "Chef",
      joined: day,
      employment: "Monthly",
      salary: "30000",
      wage: "0",
      overtime_rate: "0",
      status: "Active",
    })
  ).id
  await write("salary_advances", { day, employee, total: "1000", method: "UPI" })
  const leave = await write("leave_requests", { day, until: day, employee, category: "Paid leave" })
  await write("leave_requests", {}, "approve", leave.id)
  expect((await list("attendance"))[0].status).toBe("Paid leave")
  const before = await daily()
  const d = {
    employee,
    period: day.slice(0, 7),
    bonus: "200",
    incentives: "0",
    allowances: "0",
    deductions: "0",
    recovery: "1000",
  }
  const pay = await write("payroll", d)
  await expect(write("payroll", { ...d, recovery: "0" })).rejects.toThrow()
  expect(pay.total).toBe("2920000")
  await write("payroll", {}, "approve", pay.id)
  await write("payroll", { day, total: "100", method: "Cash" }, "pay", pay.id)
  expect((await daily()).expenses - before.expenses).toBe(3020000n)
  expect(sum(await list("salary_payments"))).toBe(10000n)
})
it("maintains stock valuation through transfers and wastage", async () => {
  const p = await write("products", {
    name: "Rice",
    qty: "10",
    unit: "Kilogram",
    cost: "30",
    location: "Stores",
    minimum: "2",
  })
  const d = { day, method: "Cash", product: p.id, qty: "5", location: "Stores" }
  await write("stock_movements", { ...d, status: "Transfer", destination: "Kitchen" })
  await write("stock_movements", { ...d, status: "Wastage" })
  await expect(write("stock_movements", { ...d, status: "Consumption" })).rejects.toThrow()
  const r = inventory({
    products: await list("products"),
    stock_movements: await list("stock_movements"),
  })[0]
  expect(r.qty).toBe("500")
  expect(r.total).toBe("15000")
})
it("tracks vendor returns against the original invoice and paid balance", async () => {
  const supplier = (await write("suppliers", { name: "Fruit store", mobile: "9000000001" })).id
  const product = (
    await write("products", {
      name: "Apple",
      qty: "0",
      unit: "Piece",
      minimum: "1",
      cost: "10",
      location: "Kitchen",
    })
  ).id
  const movement = { day, product, qty: "4", location: "Kitchen", method: "Cash" }
  const invoice = await write("purchases", {
    ...movement,
    supplier,
    name: "P-23",
    cost: "10",
    paid: "30",
  })
  await write("stock_movements", {
    ...movement,
    qty: "2",
    purchase: invoice.id,
    status: "Purchase return",
  })
  const [updated] = await list("purchases")
  expect(updated.total).toBe("2000")
  expect(updated.paid).toBe("2000")
  await expect(
    write("stock_movements", { ...movement, purchase: invoice.id, status: "Purchase return" }),
  ).rejects.toThrow()
})
it("reconciles cash movements and calendar cutoffs", async () => {
  expect(range("Financial year", "2026-03-31", "", "")).toEqual(["2025-04-01", "2026-03-31"])
  expect(range("Financial year", "2026-04-01", "", "")).toEqual(["2026-04-01", "2026-04-01"])
  const before = statement(await data(), [day, day], "Cash flow")
  const accounts = await list("accounts")
  await write("journal_entries", {
    day,
    name: "Deposit",
    debit: accounts.find((a) => a.name === "Bank")!.id,
    credit: accounts.find((a) => a.name === "Cash")!.id,
    total: "200",
  })
  expect(statement(await data(), [day, day], "Cash flow")).toEqual(before)
})
it("balances the trial balance and rejects incomplete journal commits", async () => {
  const trial = statement(await data(), [day, day], "Trial balance")
  expect(sum(trial, "debit")).toBe(sum(trial, "credit"))
  await expect(
    embedded(db, async (q) =>
      (await scope(q, demoUser, branch)).add("journal_entries", {
        ref: crypto.randomUUID(),
        name: "Unbalanced",
      }),
    ),
  ).rejects.toThrow()
})
it("loads authorized views in two queries and skips unchanged snapshots", async () => {
  await embedded(db, async (q) => {
    const scoped = await scope(q, demoUser, branch)
    let calls = 0
    const get = async (view: string, params: Row = {}) =>
      workspace(
        async (...args) => {
          calls++
          return q(...args)
        },
        demoUser,
        new URLSearchParams({ branch, view, ...params }),
      )
    const main = await get("Dashboard")
    expect(calls).toBe(2)
    if (!("data" in main) || !main.data) throw Error("missing dashboard")
    expect(main.data.audit_logs).toBeUndefined()
    expect(main.data.employees?.[0]?.salary).toBeUndefined()
    expect(stats(main.data, [day, day])).toEqual(
      stats(
        { accounts: await scoped.list("accounts"), journal_lines: await scoped.list("journal_lines") },
        [day, day],
      ),
    )
    expect(await get("Dashboard", { version: main.version })).toHaveProperty("unchanged", true)
    expect(calls).toBe(3)
    for (const v of [
      "Hotel",
      "RoomReports",
      "Outstanding",
      "Restaurant",
      "Inventory",
      "Employees",
      "Expenses",
      "Finance",
      "Approvals",
      "Search",
      "Administration",
      "Forms",
      "Bills",
      "Salaries",
      "Logs",
    ]) {
      expect(await get(v)).toHaveProperty("data")
    }
    const form = await get("Forms", { table: "sales" })
    expect(form).toHaveProperty("data.customers")
    expect(form).not.toHaveProperty("data.employees")
    expect(form).not.toHaveProperty("data.purchases")
    expect(main.data.employees[0].headcount).toBe(String((await scoped.list("employees")).length))
    expect(main.data.attendance.length).toBeLessThanOrEqual(4)
    const [sale] = await scoped.list("sales")
    expect(await get("Detail", { table: "sales", id: sale.id })).toHaveProperty(
      "data.sales.0.id",
      sale.id,
    )
    const receipt = await get("Detail", { table: "sales", id: sale.id })
    if (!("data" in receipt) || !receipt.data) throw Error("missing receipt")
    const entries = receipt.data.journal_entries
    expect(entries.length).toBeGreaterThan(0)
    expect(entries.every((e) => e.ref === sale.id)).toBe(true)
    expect(receipt.data.journal_lines.every((l) => entries.some((e) => e.id === l.entry))).toBe(true)
    expect(sum(receipt.data.journal_lines, "debit")).toBe(sum(receipt.data.journal_lines, "credit"))
    expect(await get("Detail", { table: "suppliers", id: crypto.randomUUID() })).toHaveProperty(
      "data.payments",
    )
    await expect(get("Sales", { branch: crypto.randomUUID() })).rejects.toThrow(/access/)
    await expect(get("constructor")).rejects.toThrow(/Unknown/)
    await scoped.log(crypto.randomUUID(), "New write")
    expect(await get("Dashboard", { version: main.version })).toHaveProperty("data")
  })
}, 60000)
it("pages histories, keeps exact numbers and rechecks access on cache validation", async () => {
  await embedded(db, async (q) => {
    const scoped = await scope(q, demoUser, branch)
    for (let i = 0; i < 13; i++)
      await scoped.add("expenses", {
        name: "Test " + i,
        total: "9007199254740993",
        day: "2099-01-01",
        status: "Pending",
        category: (await scoped.list("expense_categories"))[0]?.id,
      })
    const get = (page: string, version = "") =>
      workspace(q, demoUser, new URLSearchParams({ branch, view: "Bills", page, version }))
    const first = await get("0"),
      second = await get("1")
    if (!("data" in first) || !first.data || !("data" in second) || !second.data)
      throw Error("missing records")
    expect(first.data.expenses.length).toBe(12)
    expect(first.data.expenses[0].total).toBe("9007199254740993")
    expect(first.data.expenses.some((e) => e.id === second.data.expenses[0].id)).toBe(false)
    await q("update business_members set role='Cashier' where profile=$1::uuid and branch_id=$2::uuid", [
      demoUser,
      branch,
    ])
    const restricted = await get("0", first.version)
    expect(restricted).toHaveProperty("data")
    expect(restricted).not.toHaveProperty("data.expenses")
    expect(restricted).not.toHaveProperty("count")
    await q("update business_members set role=$3 where profile=$1::uuid and branch_id=$2::uuid", [
      demoUser,
      branch,
      scoped.m.role,
    ])
  })
}, 60000)
