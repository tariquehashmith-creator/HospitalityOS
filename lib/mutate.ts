import { z } from "zod"
import { allow, ensure, resources, type Row, type Store, type Table } from "./store"
import { fields, readable, today } from "./spec"
import { Ledger, clean, finance, n } from "./finance"
import { sale, close, refund } from "./sales"
import { charge, reserve, hotel } from "./hotel"
import { approve, employeeEntry } from "./payroll"
import { stock } from "./stock"
const editable = [
  "recurring_expenses",
  "customers",
  "rooms",
  "guests",
  "expenses",
  "employees",
  "attendance",
  "suppliers",
  "reservations",
  "payroll",
  "business_settings",
]
export async function mutate(
  db: Store,
  t: Table,
  action: string,
  input: Row,
  id: string,
  request: string,
) {
  const { m } = db
  ensure(resources.includes(t) && readable(t, m.permissions), "Permission denied", 403)
  allow(
    m,
    action === "approve" || action === "reject"
      ? "approve"
      : action === "cancel" || action === "refund"
        ? "cancel"
        : action === "edit" ||
            action === "pause" ||
            action === "resume" ||
            action === "checkin" ||
            action === "checkout"
          ? "edit"
          : "create",
  )
  if (t === "business_settings") allow(m, "settings")
  if (t === "rooms") allow(m, "hotel")
  const old = id ? await db.get(t, id) : undefined
  const form =
    action === "pay" ? "payment" : action === "refund" ? "refund" : action === "lock" ? "lock" : t
  const d = ["create", "edit", "pay", "refund", "lock"].includes(action) ? clean(form, input) : {}
  const l = await Ledger.open(
    db,
    t === "recurring_expenses"
      ? undefined
      : d.day || (t === "expenses" && action === "approve" ? old?.day : undefined),
    z.uuid().parse(request),
  )
  if (t === "attendance" && old && action === "edit")
    ensure(old.employee === d.employee, "Edit attendance for the original employee")
  if (old && ["edit", "approve", "reject"].includes(action) && l.settings.locked)
    ensure(
      old.day > l.settings.locked || !["expenses", "attendance", "payroll"].includes(t),
      "Period locked",
    )
  async function write(): Promise<Row> {
    if (t === "recurring_expenses" && (action === "pause" || action === "resume")) {
      ensure(old?.status === (action === "pause" ? "Active" : "Paused"), "Schedule status changed", 409)
      return db.update(t, id, { status: action === "pause" ? "Paused" : "Active" })
    }
    if (action === "lock" && t === "business_settings") {
      ensure(d.day < today(l.settings.timezone, l.settings.closing), "Only completed days can be locked")
      ensure(!l.settings.locked || d.day > l.settings.locked, "Period is already locked")
      return db.update(t, l.settings.id, { locked: d.day })
    }
    if (action === "create" || action === "edit") {
      ensure(
        Boolean(fields[t]) && (action === "create" ? !id : old && editable.includes(t)),
        "Unsupported change",
      )
      switch (t) {
        case "business_settings":
          ensure(old && n(d.gst) <= 10000n && /^[\w-]+$/.test(d.prefix), "Check GST and invoice prefix")
          try {
            today(d.timezone)
          } catch {
            throw new Error("Timezone")
          }
          return db.update(t, old.id, d)
        case "sales":
          if (d.booking) allow(m, "hotel")
          return sale(l, d)
        case "daily_closings":
          return close(l, d)
        case "recurring_expenses":
          ensure(n(d.total) > 0n, "Enter a positive recurring amount")
          return old ? db.update(t, id, d) : db.add(t, { ...d, status: "Active" })
        case "expenses":
          if (d.account) {
            allow(m, "finance")
            const acc = await db.get("accounts", d.account)
            ensure(
              ["Cash", "Bank", "UPI"].includes(acc.kind) || ["Cash", "Bank", "UPI"].includes(acc.name),
              "Select a payment account",
            )
          }
          ensure(
            n(d.total) > 0n && n(d.paid) <= n(d.total) && (!old || old.status === "Pending"),
            "Check amount or expense status",
          )
          return old ? db.update(t, id, d) : db.add(t, { ...d, status: "Pending" })
        case "rooms":
          ensure(old?.status !== "Occupied", "Occupied room")
          break
        case "housekeeping_tasks": {
          const room = await db.get("rooms", d.room)
          ensure(room.status !== "Occupied", "Occupied room")
          await db.update("rooms", room.id, { status: d.status })
          return db.add(t, { ...d, name: room.name, day: l.day })
        }
        case "reservations":
          return reserve(l, d, old)
        case "room_charges":
          return charge(l, d)
        case "attendance":
        case "leave_requests":
        case "salary_advances":
        case "payroll":
          return employeeEntry(l, t, d, old)
        case "products":
        case "stock_movements":
        case "purchases":
          return stock(l, t, d)
        case "journal_entries":
        case "accounts":
        case "partners":
        case "partner_transactions":
          return finance(l, t, d)
      }
      return old ? db.update(t, id, d) : db.add(t, { day: l.day, ...d })
    }
    ensure(old, "Record required")
    if (
      (action === "approve" || action === "reject") &&
      (t === "payroll" || t === "expenses" || t === "leave_requests")
    ) {
      ensure(old.status === "Pending", "Already processed")
      return action === "approve" ? approve(l, t, old) : db.update(t, id, { status: "Rejected" })
    }
    if (action === "cancel") {
      ensure(
        (t === "sales" && old.status === "Posted") ||
          (t === "expenses" && ["Approved", "Pending"].includes(old.status)) ||
          (t === "reservations" && old.status === "Reserved"),
        "Cannot cancel",
      )
      if (t === "sales")
        ensure(!(await db.list("refunds", "sale=$3::uuid", [id])).length, "Already refunded in part")
      await l.reverse(id)
      return db.update(t, id, { status: "Cancelled" })
    }
    if (action === "pay") {
      if (d.account) allow(m, "finance")
      ensure(
        ["sales", "reservations", "expenses", "payroll", "purchases"].includes(t) &&
          ["Posted", "Checked out", "Occupied", "Reserved", "Approved", "Locked"].includes(old.status) &&
          n(d.total) > 0n,
        "Cannot pay this record",
      )
      return l.pay(t, old, n(d.total), d.method, d.account)
    }
    if (action === "refund" && t === "sales") return refund(l, old, d)
    if (t === "reservations") return hotel(l, action, old)
    throw new Error("Invalid action")
  }
  const result = await write()
  await db.log(z.uuid().parse(request), action + " " + t.replaceAll("_", " "), result.id)
  return result
}
