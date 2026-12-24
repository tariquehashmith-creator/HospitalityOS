import { ensure, type Row } from "./store"
import { n, sum, type Ledger } from "./finance"
export function calculate(e: Row, rows: Row[], d: Row, policy: string) {
  const days = BigInt(new Date(Date.UTC(+d.period.slice(0, 4), +d.period.slice(5, 7), 0)).getUTCDate())
  const paid = rows.reduce(
    (a, r) =>
      a + (r.status === "Half day" ? 1n : ["Unpaid leave", "Absent"].includes(r.status) ? 0n : 2n),
    0n,
  )
  const divisor = policy === "Fixed 30 days" ? 30n : days
  const payable =
    policy === "Recorded days" || e.employment === "Daily wage"
      ? paid
      : divisor * 2n - BigInt(rows.length) * 2n + paid
  const earned =
    e.employment === "Daily wage"
      ? (n(e.wage) * payable + 1n) / 2n
      : (n(e.salary) * payable + divisor) / (divisor * 2n)
  const overtime = (sum(rows, "overtime") * n(e.overtime_rate) + 50n) / 100n
  const gross = earned + overtime + n(d.bonus) + n(d.incentives) + n(d.allowances)
  const net = gross - n(d.deductions) - n(d.recovery)
  ensure(net >= 0n && earned >= 0n, "Review deductions and payable days")
  return { earned: String(earned), overtime: String(overtime), gross: String(gross), total: String(net) }
}
export async function employeeEntry(
  l: Ledger,
  t: "attendance" | "leave_requests" | "salary_advances" | "payroll",
  d: Row,
  old?: Row,
) {
  const db = l.db,
    e = await db.get("employees", d.employee)
  ensure(e.status === "Active", "Employee inactive")
  const row = { ...d, name: e.name, day: d.day || l.day }
  if (t === "attendance") {
    const runs = await db.list("payroll", "employee=$3::uuid and status='Locked'", [e.id])
    ensure(
      !runs.some((r) => [d.day, old?.day].some((day) => day?.startsWith(r.period.slice(0, 7)))),
      "Payroll is locked",
    )
    return old ? db.update(t, old.id, row) : db.add(t, row)
  }
  if (t === "leave_requests") {
    ensure(
      d.until >= d.day && (Date.parse(d.until) - Date.parse(d.day)) / 86400000 < 366,
      "Invalid leave period",
    )
    return db.add(t, { ...row, status: "Pending" })
  }
  if (t === "salary_advances") {
    const a = await db.add(t, {
      employee: e.id,
      name: e.name,
      day: l.day,
      notes: d.notes,
      method: d.method,
      total: d.total,
    })
    await l.post(a.id, "Advance · " + e.name, [
      ["Staff advances", n(d.total)],
      [d.method, -n(d.total)],
    ])
    return a
  }
  const runs = await db.list("payroll", "employee=$3::uuid and status<>'Rejected'", [e.id])
  if (old)
    ensure(
      ["Pending", "Rejected"].includes(old.status) &&
        d.employee === old.employee &&
        d.period === old.period,
      "Only pending or rejected payroll can be revised for the same period",
    )
  const advances = await db.list("salary_advances", "employee=$3::uuid", [e.id])
  ensure(
    n(d.recovery) <=
      sum(advances) -
        sum(
          runs.filter((r) => r.id !== old?.id),
          "recovery",
        ),
    "Recovery exceeds outstanding advances",
  )
  const rows = await db.list(
    "attendance",
    "employee=$3::uuid and day>=$4::date and day<$4::date+interval '1 month'",
    [e.id, d.period],
  )
  const pay = calculate(e, rows, d, l.settings.policy)
  const r = old
    ? await db.update(t, old.id, { ...row, ...pay, status: "Pending" })
    : await db.add(t, { ...row, ...pay, status: "Pending" })
  if (old)
    await db.q(
      "delete from payroll_items where business_id=$1::uuid and branch_id=$2::uuid and run=$3::uuid returning id",
      [db.m.business, db.m.branch, old.id],
    )
  for (const name of [
    "earned",
    "overtime",
    "bonus",
    "incentives",
    "allowances",
    "deductions",
    "recovery",
  ])
    await db.add("payroll_items", { name, run: r.id, total: r[name], day: l.day })
  return r
}
export async function approve(l: Ledger, t: "expenses" | "payroll" | "leave_requests", r: Row) {
  ensure(r.status === "Pending", "Already processed")
  if (t === "expenses") {
    await l.post(r.id, r.name, [
      ["Operating", n(r.total)],
      ["Vendor dues", -n(r.total)],
    ])
    const row = await l.db.update(t, r.id, { status: "Approved", paid: "0" })
    return l.pay(t, row, n(r.paid), r.method, r.account)
  }
  if (t === "payroll") {
    await l.post(r.id, "Payroll · " + r.name, [
      ["Payroll", n(r.gross) - n(r.deductions)],
      ["Staff advances", -n(r.recovery)],
      ["Salaries due", -n(r.total)],
    ])
  } else {
    for (let ms = Date.parse(r.day); ms <= Date.parse(r.until); ms += 86400000) {
      await employeeEntry(l, "attendance", {
        day: new Date(ms).toISOString().slice(0, 10),
        employee: r.employee,
        status: r.category,
        overtime: "0",
      })
    }
  }
  return l.db.update(t, r.id, { status: t === "payroll" ? "Locked" : "Approved" })
}
