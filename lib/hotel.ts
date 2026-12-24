import { ensure, type Row } from "./store"
import { n, sum, type Ledger } from "./finance"
export async function reserve(l: Ledger, d: Row, old?: Row) {
  const db = l.db,
    room = await db.get("rooms", d.room),
    guest = await db.get("guests", d.guest)
  ensure(!old || old.status === "Reserved", "Only reservations can be changed")
  ensure(
    !["Inactive", "Out of service"].includes(room.status) &&
      n(d.adults) + n(d.children) <= n(room.capacity),
    "Check room availability and capacity",
  )
  ensure(d.arrival < d.departure, "Departure must follow arrival")
  // All writes hold a branch row lock before this overlap check.
  const conflicts = await db.list(
    "reservations",
    "room=$3::uuid and status in ('Reserved','Occupied') and arrival<$4::date and departure>$5::date",
    [room.id, d.departure, d.arrival],
  )
  ensure(!conflicts.some((r) => r.id !== old?.id), "Room already reserved", 409)
  const nights = BigInt((Date.parse(d.departure) - Date.parse(d.arrival)) / 86400000)
  const rate = d.rate || room.rate,
    total = n(rate) * nights + n(d.extra) + n(d.bed)
  const info = {
    room: room.id,
    guest: guest.id,
    name: guest.name + " · " + room.name,
    arrival: d.arrival,
    departure: d.departure,
    adults: d.adults,
    children: d.children,
    extra: d.extra,
    bed: d.bed,
    rate,
    notes: d.notes,
    total: String(total),
    status: "Reserved",
    deposit: d.deposit,
  }
  if (old) {
    ensure(
      old.deposit === d.deposit && old.paid === d.paid && total >= n(old.paid),
      "Keep existing advance and deposit",
    )
    return db.update("reservations", old.id, info)
  }
  const b = await db.add("reservations", { ...info, day: l.day })
  await l.post(b.id, "Deposit · " + b.name, [
    [d.method, n(d.deposit)],
    ["Deposits", -n(d.deposit)],
  ])
  return l.pay("reservations", b, n(d.paid), d.method)
}
export async function hotel(l: Ledger, action: string, r: Row) {
  const db = l.db,
    room = await db.get("rooms", r.room)
  if (action === "checkin") {
    ensure(
      r.status === "Reserved" &&
        room.status === "Available" &&
        l.day >= r.arrival &&
        l.day < r.departure,
      "Check dates and housekeeping status",
    )
    await db.update("rooms", room.id, { status: "Occupied" })
    return db.update("reservations", r.id, { status: "Occupied", checked_in: new Date().toISOString() })
  }
  ensure(action === "checkout" && r.status === "Occupied", "Check in first")
  const transferred = sum(
    await db.list("room_charges", "booking=$3::uuid and category='Restaurant'", [r.id]),
  )
  const roomTotal = n(r.total) - transferred
  await l.post(r.id, "Check-out · " + r.name, [
    ["Customer dues", roomTotal - n(r.paid)],
    ["Guest advances", n(r.paid)],
    ["Rooms", -roomTotal],
  ])
  if (n(r.deposit)) {
    const lines = await db.list("journal_entries", "ref=$3::uuid and name like 'Deposit%'", [r.id])
    const source = (await db.list("journal_lines", "entry=$3::uuid and debit>0", [lines[0].id]))[0]
    await l.post(r.id, "Deposit returned · " + r.name, [
      ["Deposits", n(r.deposit)],
      [source.account, -n(r.deposit)],
    ])
  }
  await db.update("rooms", room.id, { status: "Cleaning" })
  await db.add("housekeeping_tasks", { day: l.day, room: room.id, name: room.name, status: "Cleaning" })
  return db.update("reservations", r.id, {
    status: "Checked out",
    checked_out: new Date().toISOString(),
  })
}
export async function charge(l: Ledger, d: Row) {
  const b = await l.db.get("reservations", d.booking)
  ensure(b.status === "Occupied" && n(d.total) > 0n, "Select an occupied room")
  await l.db.update("reservations", b.id, { total: String(n(b.total) + n(d.total)) })
  return l.db.add("room_charges", { ...d, day: l.day, category: "Room service" })
}
