import {
  ArrowDownRight,
  ArrowUpRight,
  BedDouble,
  ChevronRight,
  IndianRupee,
  Utensils,
  Wallet,
  ReceiptText,
  TrendingUp,
  ArrowRight,
} from "lucide-react"
import { AreaChart, Area, CartesianGrid, Tooltip, ResponsiveContainer, XAxis, YAxis } from "recharts"
import { Insights } from "./insights"
import { useState } from "react"
import { subDays, parseISO } from "date-fns"
import { inr, type Data } from "../lib/spec"
import { stats, roomGrid, iso, inventory, due, val, between } from "../lib/reports"
import type { Open } from "./shared"
export function Dashboard({
  data,
  period,
  day,
  go,
  open,
}: {
  data: Data
  period: string[]
  day: string
  go: (p: string) => void
  open: Open
}) {
  const [view, setView] = useState("Revenue vs expenses")
  const current = stats(data, period)
  const before = stats(data, [
    iso(subDays(parseISO(period[0]), current.length)),
    iso(subDays(parseISO(period[0]), 1)),
  ])
  const series =
    current.length === 1 ? stats(data, [iso(subDays(parseISO(period[1]), 6)), period[1]]) : current
  const rooms = roomGrid(data, day, day).filter((r) => r.status !== "Inactive")
  const groups = ["Occupied", "Available", "Reserved", "Other"].map((name, i) => ({
    name,
    color: ["#10ad7c", "#7397f7", "#f3b751", "#cbd2dc"][i],
    count: rooms.filter((r) =>
      i === 3 ? !["Occupied", "Available", "Reserved"].includes(r.status) : r.status === name,
    ).length,
  }))
  const occupied = groups[0].count
  let a = 0
  const slices = groups.map((g) => {
    const start = a
    a += (360 * g.count) / (rooms.length || 1)
    return g.color + " " + start + "deg " + a + "deg"
  })
  const payments = (data.payments || []).filter((r) => between(r, period))
  const upcoming = (data.reservations || [])
    .filter((r) => r.status === "Reserved" && r.arrival >= day)
    .sort((a, b) => a.arrival.localeCompare(b.arrival))
  const balance = (key: string) =>
    data.journal_lines
      ?.filter((r) => r.name === key || data.accounts.some((a) => a.id === r.account && a.kind === key))
      .reduce((s, r) => s + val(r.debit) - val(r.credit), 0n) || 0n
  const kpis = [
    ["Total revenue", "revenue", IndianRupee, "#059e70"],
    ["Restaurant sales", "restaurant", Utensils, "#637fee"],
    ["Room sales", "rooms", BedDouble, "#9061df"],
    ["Total expenses", "expenses", Wallet, "#ef923e"],
  ] as const
  const total = (key: (typeof kpis)[number][1], arr: typeof series) =>
    arr.reduce((s, r) => s + r[key], 0n)
  const split = view === "Revenue by source",
    profit = view === "Operating profit"
  const chart = series.map((r) => ({
    name: r.name,
    first: Number(split ? r.restaurant : profit ? r.profit : r.revenue),
    second: Number(split ? r.rooms : r.expenses),
  }))
  const labels = split ? ["Restaurant", "Rooms"] : profit ? ["Profit"] : ["Revenue", "Expenses"]
  const queue: [string, number, string][] = [
    ["Check-ins today", upcoming.filter((r) => r.arrival === day).length, "Check-in"],
    [
      "Check-outs today",
      data.reservations?.filter((r) => r.status === "Occupied" && r.departure === day).length,
      "Check-out",
    ],
    [
      "Pending approvals",
      ["expenses", "payroll", "leave_requests"]
        .flatMap((t) => data[t] || [])
        .filter((r) => r.status === "Pending").length,
      "Pending approvals",
    ],
    [
      "Low stock alerts",
      inventory(data).filter((r) => r.status === "Low stock").length,
      "Low Stock Alerts",
    ],
  ]
  const pending = (t: string) =>
    data[t]
      ?.filter((r) => ["Posted", "Approved", "Locked", "Checked out"].includes(r.status))
      .reduce((s, r) => s + due(r), 0n) || 0n
  return (
    <>
      {data.journal_lines && (
        <section className="kpis">
          {kpis.map(([title, key, Icon, color]) => {
            const value = total(key, current),
              prev = total(key, before),
              diff = prev ? ((value - prev) * 1000n) / prev : 0n
            const up = diff >= 0n,
              Arrow = up ? ArrowUpRight : ArrowDownRight
            return (
              <article
                key={key}
                className="panel kpi"
                style={{ "--accent": color } as React.CSSProperties}
              >
                <div className="row">
                  <i>
                    <Icon size={17} />
                  </i>
                  {title}
                </div>
                <strong>{inr(value)}</strong>
                <div className="row change">
                  {prev !== 0n ? (
                    <>
                      <b className={up === (key === "expenses") ? "bad" : ""}>
                        <Arrow size={14} />
                        {Math.abs(Number(diff)) / 10}%
                      </b>{" "}
                      vs previous
                    </>
                  ) : (
                    "No previous data"
                  )}
                </div>
                <div className="spark">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={series.map((r) => ({ v: Number(r[key]) }))}>
                      <defs>
                        <linearGradient id={key} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={color} stopOpacity={0.23} />
                          <stop offset="100%" stopColor={color} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <Area
                        dataKey="v"
                        stroke={color}
                        strokeWidth={2}
                        fill={"url(#" + key + ")"}
                        type="monotone"
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </article>
            )
          })}
        </section>
      )}
      <div className="dashgrid">
        {data.journal_lines && (
          <section className="panel trend">
            <div className="between">
              <div>
                <h2>Revenue overview</h2>
                <small>
                  {current.length === 1 ? "Seven days through " + current[0].name : "Selected period"}
                </small>
              </div>
              <select aria-label="Chart" value={view} onChange={(e) => setView(e.target.value)}>
                {["Revenue vs expenses", "Revenue by source", "Operating profit"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </div>
            <div className="legend row">
              {labels.map((v, i) => (
                <span key={v}>
                  <em style={{ background: i ? "#91a1ef" : "#0aaa78" }} />
                  {v}
                </span>
              ))}
            </div>
            <div style={{ height: 223 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chart} margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>
                  <defs>
                    {["#0aaf7a", "#8b9ef1"].map((c, i) => (
                      <linearGradient key={i} id={"fill" + i} x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0%" stopColor={c} stopOpacity={0.21} />
                        <stop offset="100%" stopColor={c} stopOpacity={0.01} />
                      </linearGradient>
                    ))}
                  </defs>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
                  <XAxis
                    dataKey="name"
                    stroke="var(--muted)"
                    axisLine={false}
                    tickLine={false}
                    tickMargin={9}
                    fontSize={11}
                    minTickGap={18}
                  />
                  <YAxis
                    tickFormatter={(v) => (v ? "₹" + v / 100000 + "k" : "₹0")}
                    axisLine={false}
                    tickLine={false}
                    width={49}
                    stroke="var(--muted)"
                    fontSize={11}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--panel)",
                      borderRadius: 10,
                      border: "1px solid var(--border)",
                    }}
                    formatter={(v) => inr(BigInt(String(v)))}
                  />
                  {labels.map((name, i) => (
                    <Area
                      key={name}
                      name={name}
                      dataKey={i ? "second" : "first"}
                      type="monotone"
                      fill={"url(#fill" + i + ")"}
                      stroke={i ? "#889deb" : "#09a774"}
                      strokeWidth={2.6}
                      isAnimationActive={false}
                    />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}
        {data.rooms && (
          <section className="panel occupancy">
            <div className="between">
              <h2>Room occupancy</h2>
              <button onClick={() => go("Room Dashboard")} aria-label="View rooms">
                <ChevronRight size={18} />
              </button>
            </div>
            <div
              className="ring"
              style={{
                background: rooms.length ? "conic-gradient(" + slices.join(",") + ")" : "var(--border)",
              }}
            >
              <div>
                <strong>{rooms.length ? Math.round((occupied * 100) / rooms.length) : 0}%</strong>
                <small>Occupied</small>
              </div>
            </div>
            <div className="roomlegend">
              {groups.map((g) => (
                <span key={g.name}>
                  <em style={{ background: g.color }} />
                  {g.name}
                  <b>{g.count}</b>
                </span>
              ))}
            </div>
          </section>
        )}
        <section className="panel recent">
          <div className="between">
            <h2>Recent transactions</h2>
            {data.journal_lines && (
              <button className="link" onClick={() => go("Transactions")}>
                View all <ArrowRight size={14} />
              </button>
            )}
          </div>
          {!payments.length ? (
            <p>No payments in this period</p>
          ) : (
            payments.slice(0, 6).map((r) => (
              <button key={r.id} className="transaction" onClick={() => open("payments", r)}>
                <i className={r.status === "Paid" ? "amber" : ""}>
                  {r.status === "Paid" ? <ReceiptText /> : <TrendingUp />}
                </i>
                <span>
                  {r.name}
                  <small>{r.day.split("-").reverse().join("/")}</small>
                </span>
                <small>{r.method}</small>
                <b className={r.status === "Paid" ? "" : "positive"}>
                  {r.status === "Paid" ? "−" : "+"}
                  {inr(r.total)}
                </b>
              </button>
            ))
          )}
        </section>
        <section className="panel">
          <h2>Today’s operations</h2>
          {queue
            .filter(
              ([, count, page]) =>
                count !== undefined &&
                (page !== "Low Stock Alerts" || data.products) &&
                (page !== "Pending approvals" || data.expenses),
            )
            .map(([title, count, page]) => (
              <button key={title} className="queue row" onClick={() => go(page)}>
                {title}
                <b>{count}</b>
                <ChevronRight size={15} />
              </button>
            ))}
          {upcoming.length > 0 && (
            <>
              <h3>Upcoming reservations</h3>
              {upcoming.slice(0, 3).map((r) => (
                <button className="queue between" key={r.id} onClick={() => open("reservations", r)}>
                  {r.name}
                  <small>{r.arrival.slice(5)}</small>
                </button>
              ))}
            </>
          )}
        </section>
        {data.journal_lines && (
          <section className="panel balances">
            <h2>Business summary</h2>
            <div>
              {Object.entries({
                "Operating profit": inr(total("revenue", current) - total("expenses", current)),
                "Cash balance": inr(balance("Cash")),
                "Bank & UPI": inr(balance("Bank") + balance("UPI")),
                "Customer dues": inr(balance("Customer dues")),
                "Vendor dues": inr(-balance("Vendor dues")),
                ...(data.employees
                  ? {
                      "Salary due": inr(pending("payroll")),
                      "Employees present":
                        (data.present.find((r) => r.day === day)?.total || "0") +
                        " of " +
                        data.employees[0].headcount,
                    }
                  : {}),
              }).map(([k, v]) => (
                <span key={k}>
                  {k}
                  <b>{v}</b>
                </span>
              ))}
            </div>
          </section>
        )}
        {data.journal_lines && data.expenses && (
          <Insights data={data} day={day} period={period} open={open} />
        )}
      </div>
    </>
  )
}
