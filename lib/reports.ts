import type { Row } from "./store"
import { inr, decimal, money, numeric, dates, relation, type Data } from "./spec"
import {
  format,
  eachDayOfInterval,
  startOfWeek,
  startOfMonth,
  startOfYear,
  endOfMonth,
  subMonths,
  subDays,
  parseISO,
} from "date-fns"
export const iso = (d: Date) => format(d, "yyyy-MM-dd")
export const showDate = (s: string) => s?.split("-").reverse().join("/")
export function range(key: string, day: string, from: string, to: string) {
  const now = parseISO(day),
    week = startOfWeek(now, { weekStartsOn: 1 }),
    last = subMonths(now, 1)
  const options: Record<string, [Date, Date]> = {
    Today: [now, now],
    Yesterday: [subDays(now, 1), subDays(now, 1)],
    "This week": [week, now],
    "Last week": [subDays(week, 7), subDays(week, 1)],
    "This month": [startOfMonth(now), now],
    "Last month": [startOfMonth(last), endOfMonth(last)],
    "This year": [startOfYear(now), now],
    "Financial year": [new Date(now.getFullYear() - (now.getMonth() < 3 ? 1 : 0), 3, 1), now],
    "Last 7 days": [subDays(now, 6), now],
  }
  return options[key]?.map(iso) || [from, to]
}
export const between = (r: Row, period: string[]) => r.day >= period[0] && r.day <= period[1]
export const val = (s: string) => BigInt(s || 0)
export const sumBy = (rs: Row[], k = "total") => rs.reduce((a, r) => a + val(r[k]), 0n)
export const due = (r: Row) => val(r.total) - val(r.paid)
export function stats(data: Data, period: string[]) {
  const byDay: Record<string, Record<string, bigint>> = {}
  const kinds = new Map(data.accounts?.map((a) => [a.id, a.kind]))
  for (const line of data.journal_lines || []) {
    if (!between(line, period)) continue
    const row = (byDay[line.day] ??= {})
    const kind = kinds.get(line.account)
    const v = val(line.credit) - val(line.debit)
    if (kind === "Income") row.revenue = (row.revenue || 0n) + v
    if (kind === "Expense") row.expenses = (row.expenses || 0n) - v
    if (line.name === "Restaurant" || line.name === "Rooms") row[line.name] = (row[line.name] || 0n) + v
  }
  return eachDayOfInterval({ start: parseISO(period[0]), end: parseISO(period[1]) }).map((d) => {
    const day = iso(d),
      v = byDay[day] || {},
      revenue = v.revenue || 0n,
      expenses = v.expenses || 0n
    return {
      day,
      name: format(d, "dd MMM"),
      revenue,
      expenses,
      restaurant: v.Restaurant || 0n,
      rooms: v.Rooms || 0n,
      profit: revenue - expenses,
    }
  })
}
export function inventory(data: Data) {
  const totals = new Map<string, { qty: bigint; total: bigint }>()
  for (const m of data.stock_movements || []) {
    const balance = totals.get(m.product) || { qty: 0n, total: 0n }
    balance.qty += val(m.qty)
    balance.total += val(m.total)
    totals.set(m.product, balance)
  }
  return (data.products || []).map((r) => {
    const { qty, total } = totals.get(r.id) || { qty: 0n, total: 0n }
    return {
      ...r,
      qty: String(qty),
      total: String(total),
      status: qty <= val(r.minimum) ? "Low stock" : "In stock",
    } as Row
  })
}
// Returns are linked to the invoice. Consumption is recorded by product and
// location, so the register reports net purchases without inventing lot balances.
export function expiryRegister(data: Data, day: string): Row[] {
  const returned = new Map<string, bigint>()
  const invoices = new Map(data.purchases.map((p) => [p.id, p.name]))
  for (const m of data.stock_movements) {
    if (m.status !== "Purchase return") continue
    const key = m.purchase + ":" + m.product
    returned.set(key, (returned.get(key) || 0n) - val(m.qty))
  }
  const soon = new Date(Date.parse(day) + 7 * 86400000).toISOString().slice(0, 10)
  return data.purchase_items
    .filter((item) => item.expiry)
    .map((item) => {
      const qty = val(item.qty) - (returned.get(item.purchase + ":" + item.product) || 0n)
      return {
        id: item.id,
        name: item.name,
        invoice: invoices.get(item.purchase) || "",
        day: item.day,
        expiry: item.expiry,
        qty: String(qty),
        status:
          qty <= 0n
            ? "Returned"
            : item.expiry < day
              ? "Expired"
              : item.expiry === day
                ? "Expires today"
                : item.expiry <= soon
                  ? "Within 7 days"
                  : "Later",
      }
    })
    .sort((a, b) => a.expiry.localeCompare(b.expiry))
}
export function roomGrid(data: Data, date: string, now: string) {
  return [...(data.rooms || [])]
    .sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }))
    .map((r) => {
      const b = data.reservations?.find(
        (b) =>
          b.room === r.id &&
          b.arrival <= date &&
          b.departure > date &&
          b.status !== "Cancelled" &&
          (b.status !== "Checked out" || date < now),
      )
      const status =
        date === now && r.status === "Occupied"
          ? "Occupied"
          : b
            ? b.status === "Reserved"
              ? "Reserved"
              : "Occupied"
            : date !== now && r.status === "Occupied"
              ? "Available"
              : r.status
      return { ...r, status } as Row
    })
}
export function display(data: Data, t: string, k: string, v: string) {
  if (!v) return "—"
  const link = relation(t, k)
  if (link && data[link] && !(["debit", "credit"].includes(k) && t === "journal_lines"))
    return data[link].find((r) => r.id === v)?.name || "—"
  if (t === "payroll" && k === "overtime") return inr(v)
  if (
    money.includes(k) ||
    [
      "difference",
      "outstanding",
      "balance",
      "revenue",
      "expenses",
      "profit",
      "restaurant",
      "rooms",
      "income",
      "cashflow",
    ].includes(k)
  )
    return inr(v)
  if (numeric.includes(k)) return decimal(v).replace(/\.00$/, "")
  if (dates.includes(k) || ["period", "locked", "expected_date"].includes(k)) return showDate(v)
  if (/^\d{4}-\d\d-\d\dT/.test(v))
    return new Date(v).toLocaleString("en-IN", { timeZone: data.business_settings[0].timezone })
  return v
}
export const exclude = [
  "id",
  "business_id",
  "branch_id",
  "created_by",
  "updated_at",
  "ref",
  "request",
  "reverses",
  "entry",
  "path",
  "payment",
  "run",
  "sale",
  "purchase",
]
export function columns(rows: Row[], t: string) {
  const set = new Set(rows.flatMap((r) => Object.keys(r)))
  const fields = [...new Set(["name", "day", "status", "total", "paid", ...set])]
  return fields.filter(
    (k) =>
      set.has(k) &&
      !exclude.includes(k) &&
      k !== "created_at" &&
      (!["paid", "total"].includes(k) ||
        [
          "expenses",
          "purchases",
          "sales",
          "payroll",
          "reservations",
          "payments",
          "salary_payments",
          "salary_advances",
          "partner_transactions",
          "stock_movements",
          "journal_entries",
          "daily_closings",
          "products",
          "recurring_expenses",
          "room_charges",
        ].includes(t)),
  )
}
export function statement(data: Data, period: string[], mode: string): Row[] {
  const lines = data.journal_lines || []
  const rows = (data.accounts || []).map((a) => {
    const entries = lines.filter(
      (l) =>
        l.account === a.id && l.day <= period[1] && (mode === "Balance sheet" || l.day >= period[0]),
    )
    const dr = sumBy(entries, "debit"),
      cr = sumBy(entries, "credit")
    return {
      name: a.name,
      kind: a.kind,
      debit: String(dr),
      credit: String(cr),
      balance: String(dr - cr),
    }
  })
  if (mode === "Profit and Loss")
    return rows
      .filter((a) => ["Expense", "Income"].includes(a.kind))
      .map((a) => ({ name: a.name, kind: a.kind, profit: String(-val(a.balance)) }))
  if (mode === "Cash flow") {
    const liquid = new Set(
      data.accounts
        .filter(
          (a) => ["Bank", "Cash", "UPI"].includes(a.kind) || ["Bank", "Cash", "UPI"].includes(a.name),
        )
        .map((a) => a.id),
    )
    const totals = new Map<string, bigint>()
    for (const line of lines) {
      if (!liquid.has(line.account) || line.day > period[1]) continue
      const key = line.day < period[0] ? "opening" : line.entry
      totals.set(key, (totals.get(key) || 0n) + val(line.debit) - val(line.credit))
    }
    const opening = totals.get("opening") || 0n
    totals.delete("opening")
    const amounts = [...totals.values()]
    const receipts = amounts.reduce((s, v) => (v > 0n ? s + v : s), 0n)
    const payments = amounts.reduce((s, v) => (v < 0n ? s + v : s), 0n)
    return [
      { name: "Opening funds", cashflow: String(opening) },
      { name: "Receipts", cashflow: String(receipts) },
      { name: "Payments", cashflow: String(payments) },
      { name: "Net movement", cashflow: String(receipts + payments) },
      { name: "Closing funds", cashflow: String(opening + receipts + payments) },
    ]
  }
  if (mode === "Balance sheet")
    return [
      ...rows.filter((a) => !["Expense", "Income"].includes(a.kind)),
      {
        name: "Retained earnings",
        kind: "Equity",
        balance: String(
          sumBy(
            rows.filter((a) => ["Expense", "Income"].includes(a.kind)),
            "balance",
          ),
        ),
      },
    ]
  return rows
}
