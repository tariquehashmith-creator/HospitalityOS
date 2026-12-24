import { z } from "zod"
import { createHash } from "node:crypto"
import { ensure, members, resources, type Query, type Table } from "./store"
import { readable, sections, links, relation, fields, type Data } from "./spec"

const groups: Record<string, string> = {
  Dashboard:
    "accounts journal_lines rooms reservations attendance employees payroll leave_requests expenses expense_categories products stock_movements payments",
  Restaurant: "sales customers reservations daily_closings payments",
  Hotel: sections.hotel,
  RoomReports: "reservations rooms guests accounts journal_lines",
  Expenses: sections.expenses + " suppliers purchases accounts",
  Employees: sections.private,
  Inventory: sections.inventory + " suppliers",
  Finance: sections.finance,
  Outstanding:
    "sales customers reservations guests rooms expenses suppliers purchases expense_categories accounts",
  Approvals: "expenses payroll leave_requests employees suppliers expense_categories",
  Administration: "users rights",
  Logs: "audit_logs",
  Sales: "sales customers reservations",
  Bills: "expenses suppliers expense_categories accounts",
  Salaries: "salary_payments employees",
  Forms: [...new Set([...Object.values(links), "product_categories"])].join(" "),
  Search: resources.join(" ") + " users",
}
const paged: Record<string, Table> = { Sales: "sales", Bills: "expenses", Salaries: "salary_payments" }
const linked: Partial<Record<Table, string>> = {
  refunds: "sale",
  room_charges: "booking",
  journal_lines: "entry",
  attendance: "employee",
  payroll: "employee",
  salary_advances: "employee",
  salary_payments: "employee",
  leave_requests: "employee",
  stock_movements: "product",
  audit_logs: "ref",
  sale_items: "sale",
  purchase_items: "purchase",
}
const tenant = "business_id=$1::uuid and branch_id=$2::uuid"
const order = " order by day desc,created_at desc,id"
const sources: Table[] = ["sales", "reservations", "payroll", "expenses", "purchases"]
// Convert numerics on the server, before JSON.parse could round an integer paise amount.
function part(key: string, sql: string) {
  return `select '${key}' as section,coalesce(jsonb_agg(
    (select jsonb_object_agg(key,coalesce(value,'')) from jsonb_each_text(to_jsonb(r)))
  ),'[]'::jsonb)::text as payload from (${sql}) r`
}
function dashboard(t: Table) {
  const from = ` from ${t} where ${tenant}`
  switch (t) {
    case "journal_lines":
      return (
        "select day,account,name,sum(debit) debit,sum(credit) credit" +
        from +
        " group by day,account,name"
      )
    case "stock_movements":
      return "select product,sum(qty) qty,sum(total) total" + from + " group by product"
    case "products":
      return "select id,minimum" + from
    case "employees":
      return "select count(*) as headcount" + from
    case "attendance":
      return "select id,name,status,day" + from + order + " limit 4"
    case "leave_requests":
      return "select status" + from + " and status='Pending'"
    case "payroll":
      return (
        "select id,name,total,paid,status" +
        from +
        " and (status='Pending' or (status='Locked' and total>paid))" +
        order
      )
    case "expenses":
      return (
        "select day,category,status,sum(total) total" +
        from +
        " and status in ('Pending','Approved') group by day,category,status,case when status='Pending' then id end"
      )
    case "reservations":
      return "select id,room,name,status,arrival,departure" + from + " and status <> 'Cancelled'" + order
    default:
      return "select *" + from + order
  }
}
export async function workspace(q: Query, user: string, params: URLSearchParams) {
  const branches = await members(q, user)
  if (!branches.length) return { branches }
  const m = branches.find((b) => b.id === (params.get("branch") || branches[0].id))
  ensure(m, "No active branch access", 403)
  const p = m.rights.split(",")
  ensure(p.includes("view"), "Permission denied", 403)
  const view = params.get("view") || "Dashboard"
  const detail = view === "Detail"
  const target = z
    .string()
    .max(40)
    .parse(params.get("table") || "")
  ensure(detail || Object.hasOwn(groups, view), "Unknown workspace view")
  const page = z.coerce
    .number()
    .int()
    .min(0)
    .max(1000000)
    .parse(params.get("page") || 0)
  const limit = Object.hasOwn(paged, view) && !params.has("all") ? paged[view] : undefined
  const stamp = createHash("sha256")
    .update(JSON.stringify([user, m]))
    .digest("hex")
  const version = [stamp, view, page, !!limit, view === "Forms" ? target : ""].join(".")
  const available: string[] = resources.filter((t) => readable(t, p))
  if (p.includes("manage")) available.push("users", "rights")
  const meta = { branch: m.id, branches, available, version, stamp }
  if (!detail && params.get("version") === version) return { ...meta, unchanged: true }
  const args = [m.business_id, m.id, user, m.role, m.rights]
  if (detail) {
    ensure(
      available.includes(target) || target === "payments" || target === "files",
      "Permission denied",
      403,
    )
    args.push(z.uuid().parse(params.get("id")))
  }
  const formTables =
    view === "Forms" && target
      ? (Object.hasOwn(fields, target) ? fields[target] : "")
          ?.split(" ")
          .map((k) => relation(target, k.replace("?", "")))
          .filter(Boolean)
      : undefined
  const journalHistory =
    detail &&
    p.includes("finance") &&
    [
      "sales",
      "reservations",
      "expenses",
      "purchases",
      "payroll",
      "salary_advances",
      "partner_transactions",
      "stock_movements",
      "journal_entries",
    ].includes(target)
  const journalWhere =
    target === "journal_entries"
      ? "ref=(select ref from journal_entries where " + tenant + " and id=$6::uuid) or id=$6::uuid"
      : "ref=$6::uuid"
  const wanted = new Set([
    "business_settings",
    "notifications",
    ...(detail
      ? [
          ...groups.Forms.split(" "),
          ...Object.keys(linked),
          ...(journalHistory ? ["journal_entries"] : []),
          target,
          "payments",
          ...(["suppliers", "recurring_expenses"].includes(target) ? ["expenses"] : []),
        ]
      : (formTables ?? groups[view].split(" "))),
  ])
  const pieces: string[] = []
  for (const t of resources) {
    if (!available.includes(t) || !wanted.has(t)) continue
    let sql = "select * from " + t + " where " + tenant + order
    if (view === "Dashboard") {
      sql = dashboard(t)
      if (t === "attendance")
        pieces.push(
          part(
            "present",
            "select day,count(*) as total from attendance where " +
              tenant +
              " and status='Present' group by day",
          ),
        )
    }
    if (view === "Search" && t === "journal_lines")
      sql = "select id,name,entry from " + t + " where " + tenant + order
    else if (view === "Search" && t !== "business_settings" && t !== "notifications")
      sql = "select id,name from " + t + " where " + tenant + order
    if (view === "RoomReports" && t === "journal_lines") sql = dashboard(t)
    if (view === "Forms" && t !== "business_settings" && t !== "notifications") {
      const extra =
        t === "accounts"
          ? ",kind"
          : t === "employees"
            ? ",code"
            : t === "reservations"
              ? ",arrival"
              : ["guests", "customers", "suppliers"].includes(t)
                ? ",mobile"
                : ""
      sql =
        "select id,name,status" +
        extra +
        " from " +
        t +
        " where " +
        tenant +
        (t === "reservations" && target === "sales" ? " and status='Occupied'" : "") +
        order
    }
    if ((view === "Sales" || view === "Restaurant") && t === "reservations")
      sql = "select id,name from reservations where " + tenant
    if (view === "Salaries" && t === "employees") sql = "select id,name from employees where " + tenant
    if (detail) {
      const filters: string[] = []
      if (t === target || t === "notifications") filters.push("id=$6::uuid")
      if (linked[t]) filters.push(linked[t] + "=$6::uuid")
      if (journalHistory && t === "journal_entries") filters.push(journalWhere)
      if (journalHistory && t === "journal_lines")
        filters.push(
          "entry in (select id from journal_entries where " + tenant + " and (" + journalWhere + "))",
        )
      if (t === "expenses" && target === "recurring_expenses") filters.push("recurring=$6::uuid")
      if (t === "reservations" && target === "guests") filters.push("guest=$6::uuid")
      if (t === "payroll" && target === "payroll")
        filters.push("employee=(select employee from payroll where " + tenant + " and id=$6::uuid)")
      if ((t === "expenses" || t === "purchases") && target === "suppliers")
        filters.push("supplier=$6::uuid")
      if (filters.length)
        sql = "select * from " + t + " where " + tenant + " and (" + filters.join(" or ") + ")" + order
      else if (t !== "business_settings")
        sql =
          "select id,name,status" +
          (t === "accounts" ? ",kind" : "") +
          " from " +
          t +
          " where " +
          tenant +
          order
    }
    if (t === limit) {
      args.push(String(page * 12))
      sql += " limit 12 offset $6::int"
      pieces.push(part("count", "select count(*) as total from " + t + " where " + tenant))
    }
    pieces.push(part(t, sql))
  }

  const allowedSources = sources.filter(
    (t) => available.includes(t) && (view !== "Restaurant" || t === "sales"),
  )
  if (wanted.has("payments") && allowedSources.length) {
    const supplier = detail && target === "suppliers"
    const refs = allowedSources
      .filter((t) => !supplier || t === "purchases" || t === "expenses")
      .map(
        (t) => "select id from " + t + " where " + tenant + (supplier ? " and supplier=$6::uuid" : ""),
      )
    let condition = tenant + " and ref in (" + refs.join(" union all ") + ")"
    if (detail && !supplier) condition += " and (ref=$6::uuid or id=$6::uuid)"
    if (view === "Dashboard") {
      pieces.push(
        part(
          "receipts",
          "select day,method,sum(total) total,'Received' as status from payments where " +
            condition +
            " and status='Received' group by day,method",
        ),
      )
      pieces.push(
        part(
          "payments",
          "select * from (select id,name,total,method,status,day,created_at,row_number() over(partition by day order by created_at desc,id) as position from payments where " +
            condition +
            ") recent where position<=6" +
            order,
        ),
      )
    } else
      pieces.push(
        part(
          "payments",
          "select " +
            (view === "Search" ? "id,name" : "*") +
            " from payments where " +
            condition +
            order,
        ),
      )
  }
  if (detail || view === "Search")
    pieces.push(
      part(
        "files",
        "select id,ref,name,resource,status from attachments where " +
          tenant +
          (detail ? " and (ref=$6::uuid or id=$6::uuid)" : "") +
          order,
      ),
    )
  if (p.includes("manage") && wanted.has("users"))
    pieces.push(
      part(
        "users",
        `select m.id,p.name,m.role,case when m.active then 'Active' else 'Inactive' end as status from business_members m join profiles p on p.id=m.profile where m.business_id=$1::uuid and m.branch_id=$2::uuid` +
          (detail ? " and m.id=$6::uuid" : ""),
      ),
    )
  if (p.includes("manage") && wanted.has("rights"))
    pieces.push(
      part(
        "rights",
        "select role as name,string_agg(permission,', ' order by permission) as permissions from role_permissions group by role",
      ),
    )
  // Recheck both membership and grants in the same snapshot as the business data.
  const rows = await q(
    `select * from (${pieces.join(" union all ")}) snapshot
    where exists(select 1 from business_members m where ${tenant} and profile=$3::uuid and active and role=$4
    and (select string_agg(permission,',' order by permission) from role_permissions where role=m.role)=$5)`,
    args,
  )
  ensure(rows.length, "Access changed. Reload your workspace.", 403)
  const data: Data = { payments: [], files: [] }
  for (const row of rows) data[row.section] = JSON.parse(row.payload)
  const count = Number(data.count?.[0].total)
  delete data.count
  if (!p.includes("private") && data.journal_entries) {
    const privateRefs = new Set(
      data.journal_lines
        .filter((r) => ["Salaries due", "Staff advances", "Payroll"].includes(r.name))
        .map((r) => r.entry),
    )
    for (const e of data.journal_entries) if (privateRefs.has(e.id)) e.name = "Staff transaction"
  }
  data.notifications = data.notifications.filter((r) =>
    p.includes(r.name.startsWith("Low stock") ? "inventory" : "expenses"),
  )
  data.files = data.files
    .filter((r) => readable(r.resource, p))
    .map(({ id, ref, name, status }) => ({ id, ref, name, status }))
  return { ...meta, data, ...(limit && Number.isFinite(count) ? { count, page } : {}) }
}
