import { z } from "zod"
export type Row = Record<string, string>
export type Query = (sql: string, values?: string[]) => Promise<Row[]>
export type Member = {
  user: string
  business: string
  branch: string
  role: string
  permissions: string[]
}
export class Problem extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message)
  }
}
export function ensure(value: unknown, message: string, status = 400): asserts value {
  if (!value) throw new Problem(message, status)
}
export function allow(m: Member, ...permissions: string[]) {
  ensure(
    permissions.every((p) => m.permissions.includes(p)),
    "Permission denied",
    403,
  )
}
export async function members(q: Query, user: string) {
  return q(
    `select m.branch_id as id,m.business_id,b.name as business,r.name as branch,p.name,m.role,
(select string_agg(permission,',' order by permission) from role_permissions where role=m.role) as rights,
coalesce((select c.changed_at::text from changes c where c.business_id=m.business_id and c.branch_id=m.branch_id),'') as revision
from business_members m join businesses b on b.id=m.business_id join branches r on r.id=m.branch_id join profiles p on p.id=m.profile
where m.profile=$1::uuid and m.active order by b.name,r.name`,
    [user],
  )
}
export async function scope(q: Query, user: string, branch: string, write = false) {
  z.uuid().parse(branch)
  if (write)
    await q(
      "select id from branches where id=$1::uuid and exists(select 1 from business_members where profile=$2::uuid and branch_id=branches.id and active) for update",
      [branch, user],
    )
  const row = (await members(q, user)).find((r) => r.id === branch)
  ensure(row, "No active branch access", 403)
  const m: Member = {
    user,
    business: row.business_id,
    branch,
    role: row.role,
    permissions: row.rights.split(","),
  }
  allow(m, "view")
  return new Store(q, m)
}
export const resources = [
  "business_settings",
  "accounts",
  "partners",
  "customers",
  "rooms",
  "room_types",
  "guests",
  "reservations",
  "room_charges",
  "housekeeping_tasks",
  "sales",
  "sale_items",
  "payments",
  "payment_allocations",
  "refunds",
  "daily_closings",
  "expense_categories",
  "suppliers",
  "expenses",
  "recurring_expenses",
  "departments",
  "shifts",
  "employees",
  "employee_documents",
  "attendance",
  "leave_requests",
  "payroll",
  "payroll_items",
  "salary_advances",
  "salary_payments",
  "product_categories",
  "products",
  "purchases",
  "purchase_items",
  "stock_movements",
  "journal_entries",
  "journal_lines",
  "partner_transactions",
  "attachments",
  "notifications",
  "audit_logs",
] as const
export type Table = (typeof resources)[number]
const casts: Row = {
  id: "uuid",
  business_id: "uuid",
  branch_id: "uuid",
  created_by: "uuid",
  created_at: "timestamptz",
  updated_at: "timestamptz",
  day: "date",
  total: "bigint",
  paid: "bigint",
  gst: "bigint",
  locked: "date",
  share: "bigint",
  room_type: "uuid",
  capacity: "int",
  rate: "bigint",
  bed: "bigint",
  extra: "bigint",
  room: "uuid",
  guest: "uuid",
  arrival: "date",
  departure: "date",
  adults: "int",
  children: "int",
  deposit: "bigint",
  checked_in: "timestamptz",
  checked_out: "timestamptz",
  booking: "uuid",
  customer: "uuid",
  subtotal: "bigint",
  discount: "bigint",
  tax: "bigint",
  sale: "uuid",
  qty: "bigint",
  price: "bigint",
  account: "uuid",
  ref: "uuid",
  payment: "uuid",
  expected: "bigint",
  category: "uuid",
  supplier: "uuid",
  recurring: "uuid",
  start_time: "time",
  end_time: "time",
  dob: "date",
  department: "uuid",
  joined: "date",
  leaving: "date",
  salary: "bigint",
  wage: "bigint",
  overtime_rate: "bigint",
  shift: "uuid",
  employee: "uuid",
  overtime: "bigint",
  until: "date",
  period: "date",
  earned: "bigint",
  bonus: "bigint",
  incentives: "bigint",
  allowances: "bigint",
  deductions: "bigint",
  recovery: "bigint",
  gross: "bigint",
  run: "uuid",
  minimum: "bigint",
  cost: "bigint",
  purchase: "uuid",
  product: "uuid",
  expiry: "date",
  reverses: "uuid",
  entry: "uuid",
  debit: "bigint",
  credit: "bigint",
  partner: "uuid",
  request: "uuid",
}
const bind = (table: Table, key: string, i: number) =>
  "$" +
  i +
  "::" +
  (key === "category" && ["room_charges", "leave_requests"].includes(table)
    ? "text"
    : casts[key] || "text")
export class Store {
  constructor(
    readonly q: Query,
    readonly m: Member,
  ) {}
  async list(table: Table, where = "true", values: string[] = []) {
    ensure(resources.includes(table), "Unknown table")
    return this.q(
      `select * from ${table} where business_id=$1::uuid and branch_id=$2::uuid and (${where}) order by day desc,created_at desc,id`,
      [this.m.business, this.m.branch, ...values],
    )
  }
  async get(table: Table, id: string) {
    const row = (await this.list(table, "id=$3::uuid", [z.uuid().parse(id)]))[0]
    ensure(row, "Record unavailable", 404)
    return row
  }
  async add(table: Table, data: Row) {
    const row: Row = {
      ...data,
      business_id: this.m.business,
      branch_id: this.m.branch,
      created_by: this.m.user,
    }
    const keys = Object.keys(row).filter((k) => row[k] !== undefined && row[k] !== "")
    ensure(resources.includes(table) && keys.every((k) => /^[a-z_]+$/.test(k)), "Invalid fields")
    return (
      await this.q(
        `insert into ${table} (${keys.join(",")}) values (${keys.map((k, i) => bind(table, k, i + 1))}) returning *`,
        keys.map((k) => row[k]),
      )
    )[0]
  }
  async update(table: Table, id: string, data: Row) {
    const keys = Object.keys(data).filter((k) => data[k] !== undefined)
    ensure(resources.includes(table) && keys.every((k) => /^[a-z_]+$/.test(k)), "Invalid fields")
    const result = await this.q(
      `update ${table} set updated_at=now(),${keys.map((k, i) => k + "=" + bind(table, k, i + 4))} where business_id=$1::uuid and branch_id=$2::uuid and id=$3::uuid returning *`,
      [this.m.business, this.m.branch, id, ...keys.map((k) => data[k])],
    )
    ensure(result.length, "Record unavailable", 404)
    return result[0]
  }
  async log(request: string, name: string, ref?: string) {
    await this.q(
      `with logged as (
        insert into audit_logs(business_id,branch_id,created_by,request,name,ref)
        values($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5,nullif($6,'')::uuid)
        returning business_id,branch_id
      ) insert into changes(business_id,branch_id) select business_id,branch_id from logged
        on conflict(branch_id) do update set changed_at=clock_timestamp() returning branch_id`,
      [this.m.business, this.m.branch, this.m.user, request, name, ref || ""],
    )
  }
}
