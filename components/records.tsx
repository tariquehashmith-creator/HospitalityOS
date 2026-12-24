import { Reconcile } from "./reconcile"
import { Team } from "./team"
import { useState, useEffect, useRef } from "react"
import { flushSync } from "react-dom"
import { useTable } from "@tanstack/react-table"
import { ArrowUpDown, ChevronLeft, ChevronRight, FileText, Printer, Sheet, Plus } from "lucide-react"
import { eachDayOfInterval, parseISO, format } from "date-fns"
import { type Context, titleFor } from "./shared"
import { Button } from "./ui/button"
import { download } from "./download"
import { fields, label, inr } from "../lib/spec"
import {
  between,
  columns,
  display,
  inventory,
  expiryRegister,
  roomGrid,
  due,
  iso,
  statement,
  stats,
  sumBy,
  val,
} from "../lib/reports"
import type { Row } from "../lib/store"
const extra: Record<string, string[]> = {
  sales: ["customers"],
  rooms: ["room_types"],
  reservations: ["guests", "room_charges"],
  expenses: ["suppliers", "expense_categories"],
  employees: ["departments", "shifts"],
  products: ["product_categories"],
  purchases: ["suppliers"],
  business_settings: ["branch"],
  payroll: ["salary_advances"],
  accounts: ["journal_entries"],
  partners: ["partner_transactions"],
}
const reports: Record<string, string[]> = {
  "Financial Reports": [
    "Trial balance",
    "Balance sheet",
    "Profit and Loss",
    "Cash flow",
    "General ledger",
    "Daily summary",
    "Monthly performance",
    "Yearly performance",
    "Partner accounts",
  ],
  "Sales Reports": ["Sales", "Payment methods", "Customer outstanding"],
  "Room Reports": ["Reservations", "Room revenue", "Room occupancy"],
  "Expense Reports": ["Expenses", "Expense categories", "Vendor outstanding"],
  "Employee Reports": ["Attendance", "Leave requests"],
  "Payroll Reports": ["Payroll", "Salary payments", "Outstanding salaries"],
  "Inventory Reports": ["Stock", "Purchases", "Movements"],
}
function grouped(rows: Row[], key: string) {
  const result = new Map<string, bigint>()
  for (const r of rows) result.set(r[key], (result.get(r[key]) || 0n) + val(r.total))
  return [...result].map(([name, total]) => ({ name, total: String(total) }))
}
export function Records({ ctx, page, table }: { ctx: Context; page: string; table: string }) {
  const { data, day, period, open, can, local, branch } = ctx
  const [query, setQuery] = useState(""),
    [order, sort] = useState(""),
    [desc, reverse] = useState(false),
    [index, paginate] = useState(0)
  const remote = ctx.historyPage
  const queued = useRef("")
  function changePage(value: number) {
    paginate(value)
    remote?.load(value)
  }
  const [printing, printAll] = useState(false)
  useEffect(() => {
    function before() {
      flushSync(() => printAll(true))
    }
    function after() {
      printAll(false)
    }
    window.addEventListener("beforeprint", before)
    window.addEventListener("afterprint", after)
    return () => {
      window.removeEventListener("beforeprint", before)
      window.removeEventListener("afterprint", after)
    }
  }, [])
  const modes = reports[page]
  const [mode, select] = useState(modes?.[0] || page)
  const t =
    (
      {
        Purchases: "purchases",
        Movements: "stock_movements",
        "Salary payments": "salary_payments",
        "Leave requests": "leave_requests",
        "Partner accounts": "partner_transactions",
      } as Row
    )[mode] || table
  const dates = eachDayOfInterval({ start: parseISO(period[0]), end: parseISO(period[1]) })
  const history = (rs: Row[]) => rs.filter((r) => between(r, period))
  const outstanding = (tables: string[]) =>
    tables.flatMap((table) =>
      (data[table] || [])
        .filter((r) => ["Approved", "Posted", "Locked", "Checked out"].includes(r.status) && due(r) > 0n)
        .map((r) => ({ ...r, source: table, outstanding: String(due(r)) })),
    )
  let rows: Row[] = data[t] || []
  if (page === "Expiry Tracking") rows = expiryRegister(data, day)
  if (t === "rooms") rows = roomGrid(data, day, day)
  if (t === "products")
    rows = inventory(
      modes
        ? { ...data, stock_movements: data.stock_movements.filter((m) => m.day <= period[1]) }
        : data,
    )
  if (t === "accounts")
    rows = rows.map((r) => {
      const lines = data.journal_lines.filter((line) => line.account === r.id)
      return { ...r, balance: String(sumBy(lines, "debit") - sumBy(lines, "credit")) }
    })
  if (t === "daily_closings")
    rows = rows.map((r) => ({ ...r, difference: String(val(r.total) - val(r.expected)) }))
  if (t === "purchases")
    rows = rows.map((r) => ({
      ...r,
      expiry: data.purchase_items.find((item) => item.purchase === r.id)?.expiry || "",
    }))
  if (t === "attendance")
    rows = rows.map((r) => {
      if (!r.start_time || !r.end_time) return r
      const minutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5))
      const diff = (minutes(r.end_time) - minutes(r.start_time) + 1440) % 1440
      return { ...r, hours: Math.floor(diff / 60) + ":" + String(diff % 60).padStart(2, "0") }
    })
  if (
    (modes ||
      [
        "Sales Overview",
        "Expense Overview",
        "Cashbook",
        "Transactions",
        "Stock Consumption",
        "Wastage",
        "Investments",
        "Withdrawals",
        "Activity Logs",
      ].includes(page)) &&
    t !== "products"
  )
    rows = history(rows)
  if (mode === "Low Stock Alerts") rows = rows.filter((r) => r.status === "Low stock")
  if (mode === "Check-in") rows = rows.filter((r) => r.status === "Reserved")
  if (mode === "Check-out") rows = rows.filter((r) => r.status === "Occupied")
  if (mode === "Salary Slips") rows = rows.filter((r) => r.status === "Locked")
  if (mode === "Cashbook") rows = rows.filter((r) => r.name === "Cash")
  if (mode === "Wastage") rows = rows.filter((r) => r.status === "Wastage")
  if (mode === "Stock Consumption") rows = rows.filter((r) => r.status !== "Wastage")
  if (mode === "Investments" || mode === "Withdrawals")
    rows = rows.filter((r) => r.kind === mode.slice(0, -1))
  if (["Customer Credit", "Customer Outstanding", "Customer outstanding"].includes(mode))
    rows = outstanding(mode === "Customer Credit" ? ["sales"] : ["sales", "reservations"])
  if (mode.toLowerCase() === "vendor outstanding") rows = outstanding(["expenses", "purchases"])
  if (mode === "Outstanding salaries") rows = outstanding(["payroll"])
  if (modes && mode.toLowerCase().includes("outstanding")) rows = history(rows)
  if (mode === "Pending approvals")
    rows = ["expenses", "payroll", "leave_requests"].flatMap((source) =>
      (data[source] || []).filter((r) => r.status === "Pending").map((r) => ({ ...r, source })),
    )
  if (["Trial balance", "Profit and Loss", "Balance sheet", "Cash flow"].includes(mode))
    rows = statement(data, period, mode)
  if (mode === "Room occupancy")
    rows = dates.map((date) => {
      const rooms = roomGrid(data, iso(date), day)
      return {
        day: iso(date),
        occupied: String(rooms.filter((r) => r.status === "Occupied").length),
        available: String(rooms.filter((r) => r.status === "Available").length),
      }
    })
  if (mode === "Room revenue")
    rows = stats(data, period).map((r) => ({ day: r.day, rooms: String(r.rooms) }))
  if (["Daily summary", "Monthly performance", "Yearly performance"].includes(mode)) {
    const groups = new Map<string, Row>()
    for (const r of stats(data, period)) {
      const name = r.day.slice(0, mode === "Daily summary" ? 10 : mode === "Monthly performance" ? 7 : 4)
      const g = groups.get(name) || { name }
      for (const k of ["revenue", "expenses", "profit"] as const) g[k] = String(val(g[k]) + r[k])
      groups.set(name, g)
    }
    rows = [...groups.values()]
  }
  if (mode === "Expense categories")
    rows = grouped(
      rows.filter((r) => r.status === "Approved"),
      "category",
    ).map((r) => ({ ...r, name: data.expense_categories.find((c) => c.id === r.name)?.name || r.name }))
  if (mode === "Payment methods")
    rows = grouped(
      history(data.payments).filter((p) =>
        data.sales.some((s) => s.id === p.ref && s.status !== "Cancelled"),
      ),
      "method",
    )
  if (t === "journal_lines" && mode === "General ledger")
    rows = rows.map((r) => ({
      ...r,
      description: data.journal_entries.find((e) => e.id === r.entry)?.name || "",
    }))
  if (["expenses", "sales", "payroll", "purchases", "reservations"].includes(t))
    rows = rows.map((r) =>
      !r.id || ["Rejected", "Cancelled", "Transferred"].includes(r.status)
        ? r
        : {
            ...r,
            settlement:
              r.status === "Pending"
                ? "Pending approval"
                : due(r) === 0n
                  ? "Paid"
                  : val(r.paid) > 0n
                    ? "Partial"
                    : "Unpaid",
            outstanding: String(due(r)),
          },
    )
  const keys = columns(rows, t).filter(
    (k) =>
      !["source", "notes", "address", "bank", "dob", "emergency", "method2"].includes(k) &&
      !(["debit", "credit"].includes(k) && mode === "Transactions") &&
      !(
        ["paid", "total"].includes(k) &&
        !rows.some((r) => r[k] && r[k] !== "0") &&
        !["sales", "expenses", "payroll", "purchases", "reservations"].includes(t)
      ),
  )
  if (
    rows.some((r) => r.total && r.total !== "0") &&
    !keys.includes("total") &&
    mode === "Payment methods"
  )
    keys.push("total")
  const read = (r: Row, k: string) => display(data, r.source || t, k, r[k])
  const filtered = !query
    ? [...rows]
    : rows.filter((r) => keys.some((k) => read(r, k).toLowerCase().includes(query.toLowerCase())))
  if (order)
    filtered.sort(
      (a, b) =>
        (desc ? -1 : 1) *
        String(a[order] || "").localeCompare(String(b[order] || ""), "en", { numeric: true }),
    )
  const total = remote?.total ?? filtered.length
  const pages = Math.max(1, Math.ceil(total / 12)),
    pos = Math.min(remote?.page ?? index, pages - 1)
  const model = useTable({
    features: {},
    columns: keys.map((id) => ({ id, accessorKey: id })),
    data: remote || printing ? filtered : filtered.slice(pos * 12, pos * 12 + 12),
  })
  function exportFile(kind: string) {
    if (remote && remote.total > 12) {
      queued.current = kind
      remote.load()
      return
    }
    if (kind === "print") {
      window.print()
      return
    }
    download(
      branch,
      mode,
      keys.map(label),
      filtered.map((r) => keys.map((k) => read(r, k))),
      kind,
    )
  }
  useEffect(() => {
    if (!remote && queued.current) {
      const kind = queued.current
      queued.current = ""
      exportFile(kind)
    }
  })
  const grid = page === "Room Dashboard" || page === "Booking Calendar"
  const create =
    !!fields[t] &&
    can("create") &&
    !modes &&
    t !== "business_settings" &&
    page !== "Pending approvals" &&
    !(t === "users" && local) &&
    !(t === "rooms" && !can("hotel"))
  const metric = ["Sales Overview", "Expense Overview", "Stock Overview", "Profit and Loss"].includes(
    page,
  )
  return (
    <>
      <div className="actions tools">
        {modes && (
          <select
            aria-label="Report"
            value={mode}
            onChange={(e) => {
              select(e.target.value)
              paginate(0)
              setQuery("")
            }}
          >
            {modes.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        )}
        {create && (
          <Button
            onClick={() =>
              open(
                t,
                page === "Wastage"
                  ? { status: "Wastage" }
                  : page === "Withdrawals"
                    ? { kind: "Withdrawal" }
                    : undefined,
                "create",
              )
            }
          >
            <Plus size={16} />
            Add {titleFor(t)}
          </Button>
        )}
        {!modes &&
          can("create") &&
          extra[t]
            ?.filter((e) => data[e] || e === "branch")
            .map((e) => (
              <Button key={e} variant="outline" onClick={() => open(e, undefined, "create")}>
                <Plus size={15} />
                {label(titleFor(e))}
              </Button>
            ))}
        {t === "business_settings" && (
          <Button onClick={() => open(t, rows[0], "edit")}>Edit settings</Button>
        )}
      </div>
      {page === "Expiry Tracking" && (
        <section className="panel">
          <h2>Purchase expiry dates</h2>
          <p>
            {rows.filter((r) => r.status === "Expired").length} expired ·{" "}
            {rows.filter((r) => ["Expires today", "Within 7 days"].includes(r.status)).length} due today
            or within 7 days
          </p>
          <p>
            Quantities show purchases less supplier returns. Check remaining stock at each location
            before disposal.
          </p>
        </section>
      )}
      {page === "Bank Accounts" && <Reconcile ctx={ctx} />}
      {["Payroll", "Attendance"].includes(page) && <Team ctx={ctx} payroll={page === "Payroll"} />}
      {metric && (
        <div className="panel metric">
          <span>
            {mode === "Profit and Loss"
              ? "Net operating profit"
              : mode === "Stock Overview"
                ? "Stock value"
                : "Recognised amount"}
          </span>
          <strong>
            {inr(
              sumBy(
                rows.filter((r) => !["Rejected", "Cancelled", "Pending"].includes(r.status)),
                mode === "Profit and Loss" ? "profit" : "total",
              ),
            )}
          </strong>
        </div>
      )}
      {grid && (
        <div className="panel roomgrid">
          {roomGrid(data, page === "Booking Calendar" ? period[0] : day, day).map((r) => (
            <button key={r.id} data-status={r.status} onClick={() => open("rooms", r)}>
              <b>{r.name}</b>
              {r.status}
            </button>
          ))}
          {!rows.length && <p>Add a room type and room to start.</p>}
        </div>
      )}
      {page === "Booking Calendar" && (
        <div className="panel scroll">
          <table>
            <thead>
              <tr>
                <th>Room</th>
                {dates.map((d) => (
                  <th key={iso(d)}>{format(d, "dd MMM")}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rooms.map((r) => (
                <tr key={r.id}>
                  <td>{r.name}</td>
                  {dates.map((d) => (
                    <td
                      key={iso(d)}
                      data-status={roomGrid(data, iso(d), day).find((a) => a.id === r.id)?.status}
                    >
                      {roomGrid(data, iso(d), day).find((a) => a.id === r.id)?.status}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <section className="panel listing">
        <div className="between tools">
          <input
            placeholder="Search records…"
            type="search"
            value={query}
            onChange={(e) => {
              if (remote) remote.load()
              setQuery(e.target.value)
              paginate(0)
            }}
          />
          {can("export") && (
            <div className="actions">
              <Button variant="outline" disabled={!filtered.length} onClick={() => exportFile("xlsx")}>
                <Sheet size={15} />
                Excel
              </Button>
              <Button variant="outline" disabled={!filtered.length} onClick={() => exportFile("pdf")}>
                <FileText size={15} />
                PDF
              </Button>
              <Button
                variant="outline"
                size="icon"
                aria-label="Print"
                onClick={() => exportFile("print")}
              >
                <Printer size={16} />
              </Button>
            </div>
          )}
        </div>
        {filtered.length ? (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {keys.map((k) => (
                    <th key={k}>
                      <button
                        onClick={() => {
                          if (remote) remote.load()
                          sort(k)
                          reverse(order === k ? !desc : false)
                        }}
                      >
                        {label(k)} <ArrowUpDown size={12} />
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {model.getRowModel().rows.map(({ original: r }, i) => (
                  <tr
                    key={r.id || i}
                    onClick={() => r.id && open(r.source || t, r)}
                    tabIndex={r.id ? 0 : undefined}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && r.id) open(r.source || t, r)
                    }}
                  >
                    {keys.map((k) => (
                      <td key={k}>
                        {k === "status" ? (
                          <span className="pill" data-status={r[k]}>
                            {r[k]}
                          </span>
                        ) : (
                          read(r, k)
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">{query ? "No matching records" : "No records to display"}</p>
        )}
        <div className="between pager">
          <small>{total} records</small>
          <div className="row">
            <Button
              variant="outline"
              size="icon"
              aria-label="Previous"
              disabled={!pos}
              onClick={() => changePage(pos - 1)}
            >
              <ChevronLeft size={16} />
            </Button>
            {pos + 1} / {pages}
            <Button
              size="icon"
              variant="outline"
              aria-label="Next"
              disabled={pos + 1 === pages}
              onClick={() => changePage(pos + 1)}
            >
              <ChevronRight size={16} />
            </Button>
          </div>
        </div>
      </section>
    </>
  )
}
