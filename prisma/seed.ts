import type { Query } from "../lib/store"
import { setup } from "../lib/setup"
import { Ledger } from "../lib/finance"
import { sale } from "../lib/sales"
import { reserve } from "../lib/hotel"
import { stock } from "../lib/stock"
import { approve } from "../lib/payroll"
import { today } from "../lib/spec"
export async function seed(q: Query, user: string) {
  await q("insert into profiles values($1::uuid,'Aarav Mehta') returning id", [user])
  const db = await setup(q, user, "The Fern Residency", "Indiranagar")
  const settings = (await db.list("business_settings"))[0]
  const day = today()
  const date = (offset: number) =>
    new Date(Date.parse(day) + offset * 86400000).toISOString().slice(0, 10)
  const categories = await db.list("expense_categories")
  const names = [
    "Fresh produce",
    "Kitchen supplies",
    "Linen service",
    "Dining essentials",
    "Dairy delivery",
    "Electricity bill",
    "Fresh vegetables",
  ]
  for (let i = -29; i <= 0; i++) {
    const l = new Ledger(db, settings, date(i))
    const total = String(2200000 + (i + 30) * 48000 + (((i + 31) * 819157) % 2600000))
    await sale(l, {
      subtotal: total,
      paid: total,
      discount: "0",
      tax: "0",
      channel: i % 3 ? "Dine-in" : "Delivery",
      method: i % 2 ? "UPI" : "Cash",
    })
    const expense = String(450000 + (((i + 31) * 295551) % 900000))
    const r = await db.add("expenses", {
      name: names[-i % 7],
      category: categories[-i % 7].id,
      day: l.day,
      total: expense,
      paid: expense,
      status: "Pending",
      method: "Bank transfer",
    })
    await approve(l, "expenses", r)
    const v = BigInt(1200000 + (((i + 30) * 368237) % 1550000))
    await l.post(crypto.randomUUID(), "Room revenue", [
      ["Bank", v],
      ["Rooms", -v],
    ])
  }
  const l = new Ledger(db, settings, day)
  for (const [i, name] of [
    "Ananya Rao",
    "Karan Shah",
    "Riya Nair",
    "Vikram Singh",
    "Aditi Joshi",
    "Arjun Kumar",
    "Meera Kapoor",
    "Ishaan Roy",
    "Diya Patel",
    "Rahul Das",
    "Neha Reddy",
    "Nikhil Jain",
  ].entries()) {
    const g = await db.add("guests", { name, mobile: "90000000" + String(i).padStart(2, "0") })
    const room = await db.add("rooms", {
      name: String(101 + i),
      capacity: "3",
      rate: "420000",
      status: i === 11 ? "Cleaning" : "Available",
    })
    if (i < 10) {
      const b = await reserve(l, {
        guest: g.id,
        room: room.id,
        arrival: date(i < 8 ? -1 : 1),
        departure: date(i < 4 ? 0 : 3),
        adults: "2",
        deposit: "0",
        paid: "0",
      })
      if (i < 8) {
        await db.update("reservations", b.id, { status: "Occupied" })
        await db.update("rooms", room.id, { status: "Occupied" })
      }
    }
    if (i < 6) {
      const e = await db.add("employees", {
        name,
        code: "EMP-0" + (i + 1),
        employment: "Monthly",
        salary: "2500000",
        designation: ["Manager", "Chef", "Waiter", "Reception", "Security", "Service"][i],
      })
      if (i < 5) await db.add("attendance", { employee: e.id, day, name, status: "Present" })
    }
  }
  for (const name of ["Basmati rice", "Sunflower oil", "Coffee beans"])
    await stock(l, "products", {
      name,
      qty: "400",
      minimum: "500",
      unit: name.endsWith("oil") ? "Litre" : "Kilogram",
      cost: "12000",
      location: "Kitchen",
    })
  await sale(l, {
    subtotal: "375000",
    paid: "375000",
    discount: "0",
    tax: "0",
    channel: "Takeaway",
    method: "UPI",
  })
}
