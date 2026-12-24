import { ensure, type Row } from "./store"
import { n, sum, type Ledger } from "./finance"
export async function sale(l: Ledger, d: Row) {
  const db = l.db,
    day = l.day
  const [checks] = await db.q(
    `select count(*)+1 as serial,
      count(*) filter(where day=$3::date and status <> 'Cancelled' and
        (channel='Consolidated' or $4='Consolidated')) as conflicts,
      (select count(*) from daily_closings where business_id=$1::uuid and branch_id=$2::uuid and day=$3::date) as closed
    from sales where business_id=$1::uuid and branch_id=$2::uuid`,
    [db.m.business, db.m.branch, day, d.channel],
  )
  ensure(checks.closed === "0", "Day already closed")
  ensure(checks.conflicts === "0", "Use either daily or individual sales")
  const base = n(d.subtotal) - n(d.discount)
  const tax = d.tax ? n(d.tax) : (base * n(l.settings.gst) + 5000n) / 10000n
  const total = base + tax,
    paid = n(d.paid),
    split = n(d.split)
  ensure(base > 0n && paid + split <= total, "Check amount, discount and payments")
  ensure(!split || d.method !== d.second, "Choose different payment methods for a split")
  const transfer = d.channel === "Room account"
  ensure(
    transfer ? d.booking && paid + split === 0n : !d.booking,
    "Room transfers need an occupied room and no direct payment",
  )
  ensure(transfer || paid + split === total || d.customer, "Select a customer for credit sales")
  const serial = checks.serial
  const name = l.settings.prefix + "-" + serial.padStart(5, "0")
  const r = await db.add("sales", {
    day,
    name,
    channel: d.channel,
    customer: d.customer,
    booking: d.booking,
    subtotal: d.subtotal,
    discount: d.discount,
    tax: String(tax),
    total: String(total),
    status: transfer ? "Transferred" : "Posted",
    notes: d.notes,
  })
  await db.add("sale_items", {
    day,
    name: d.name || d.channel,
    sale: r.id,
    qty: "100",
    price: d.subtotal,
    total: r.total,
  })
  await l.post(r.id, name, [
    ["Customer dues", total],
    ["Restaurant", -base],
    ["GST payable", -tax],
  ])
  if (transfer) {
    const b = await db.get("reservations", d.booking)
    ensure(b.status === "Occupied", "Room is not occupied")
    await db.add("room_charges", { booking: b.id, name, total: r.total, category: "Restaurant", day })
    await db.update("reservations", b.id, { total: String(n(b.total) + total) })
  }
  return l.pay("sales", await l.pay("sales", r, paid, d.method), split, d.second)
}
export async function close(l: Ledger, d: Row) {
  const lines = await l.db.list("journal_lines", "day<=$3::date and name='Cash'", [l.day])
  return l.db.add("daily_closings", {
    ...d,
    name: "Cash count",
    expected: String(sum(lines, "debit") - sum(lines, "credit")),
  })
}
export async function refund(l: Ledger, r: Row, d: Row) {
  const value = n(d.total)
  ensure(r.status === "Posted" && value > 0n && value <= n(r.paid), "Invalid refund")
  const tax = (n(r.tax) * value + n(r.total) / 2n) / n(r.total)
  await l.db.add("refunds", {
    day: l.day,
    name: r.name,
    sale: r.id,
    total: d.total,
    method: d.method,
    notes: d.notes,
  })
  await l.post(r.id, "Refund · " + r.name, [
    ["Restaurant", value - tax],
    ["GST payable", tax],
    [d.method, -value],
  ])
  return l.db.update("sales", r.id, {
    tax: String(n(r.tax) - tax),
    total: String(n(r.total) - value),
    paid: String(n(r.paid) - value),
    status: n(r.total) === value ? "Refunded" : "Posted",
  })
}
