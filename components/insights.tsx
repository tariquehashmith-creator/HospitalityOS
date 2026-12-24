import { useState } from "react"
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts"
import { parseISO, subMonths, startOfMonth, format } from "date-fns"
import { type Data, inr } from "../lib/spec"
import { stats, between, iso, roomGrid, val } from "../lib/reports"
import type { Open } from "./shared"
export function Insights({
  data,
  period,
  day,
  open,
}: {
  data: Data
  period: string[]
  day: string
  open: Open
}) {
  const [view, set] = useState("Expense categories")
  const grouped = new Map<string, bigint>()
  const add = (name: string, value: bigint) => grouped.set(name, (grouped.get(name) || 0n) + value)
  const count = view === "Room occupancy"
  if (view === "Payment methods") {
    for (const row of (data.receipts || data.payments).filter(
      (r) => r.status === "Received" && between(r, period),
    ))
      add(row.method, val(row.total))
  } else if (view === "Expense categories") {
    for (const row of data.expenses.filter((r) => r.status === "Approved" && between(r, period)))
      add(data.expense_categories.find((c) => c.id === row.category)?.name || "Other", val(row.total))
  } else if (view === "Monthly profit and loss") {
    const dates = [iso(startOfMonth(subMonths(parseISO(period[1]), 11))), period[1]]
    for (const r of stats(data, dates)) add(format(parseISO(r.day), "MMM yy"), r.profit)
  } else {
    const dates =
      period[0] === period[1] ? [iso(new Date(Date.parse(period[1]) - 6 * 86400000)), period[1]] : period
    for (const r of stats(data, dates))
      add(
        r.name,
        count
          ? BigInt(roomGrid(data, r.day, day).filter((room) => room.status === "Occupied").length)
          : r.restaurant,
      )
  }
  const series = [...grouped.entries()].map(([name, value]) => ({ name, value: Number(value) }))
  const salaries = data.payroll?.filter((p) => p.status === "Locked" && val(p.total) > val(p.paid))
  return (
    <>
      <section className="panel">
        <div className="between">
          <h2>Breakdown</h2>
          <select aria-label="Breakdown" value={view} onChange={(e) => set(e.target.value)}>
            {[
              "Expense categories",
              "Payment methods",
              "Daily sales",
              "Monthly profit and loss",
              "Room occupancy",
            ].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </div>
        {series.length ? (
          <div style={{ height: 215 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="name" fontSize={11} stroke="var(--muted)" />
                <YAxis
                  fontSize={11}
                  stroke="var(--muted)"
                  tickFormatter={(v) => (count ? String(v) : "₹" + v / 100)}
                />
                <Tooltip formatter={(v) => (count ? String(v) : inr(BigInt(String(v))))} />
                <Bar dataKey="value" fill="#0fa678" name={view} radius={[5, 5, 0, 0]} maxBarSize={50} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="empty">No records for this period</p>
        )}
      </section>
      {data.employees && (
        <section className="panel">
          <h2>Salary payments due</h2>
          {salaries.length ? (
            salaries.slice(0, 4).map((r) => (
              <button className="between queue" key={r.id} onClick={() => open("payroll", r)}>
                {r.name}
                <b>{inr(val(r.total) - val(r.paid))}</b>
              </button>
            ))
          ) : (
            <p>No unpaid approved salaries</p>
          )}
          <h3>Employee activity</h3>
          {data.attendance.slice(0, 4).map((r) => (
            <button className="between queue" key={r.id} onClick={() => open("attendance", r)}>
              {r.name}
              <span>{r.status}</span>
            </button>
          ))}
        </section>
      )}
    </>
  )
}
