import { z } from "zod"
import { ensure, type Row, type Store, type Table } from "./store"
import { typeOf, choices, methods, fields, today } from "./spec"
export function amount(value: string) {
  const [a, b = ""] = z
    .string()
    .regex(/^\d{1,11}(\.\d{1,2})?$/)
    .parse(value)
    .split(".")
  return BigInt(a) * 100n + BigInt(b.padEnd(2, "0"))
}
export const n = (v?: string) => BigInt(v || "0")
export const sum = (rows: Row[], key = "total") => rows.reduce((a, r) => a + n(r[key]), 0n)
export function clean(t: string, data: Row) {
  const d: Row = {}
  const spec = fields[t]
  ensure(typeof spec === "string", "Unknown form")
  for (const key of spec.split(" ")) {
    const k = key.replace("?", ""),
      value = data[k]?.trim()
    if (!value && key.endsWith("?")) continue
    const v = z
      .string()
      .min(1)
      .max(k === "notes" ? 2000 : 200)
      .parse(value)
    switch (typeOf(t, k)) {
      case "number":
        d[k] = String(amount(v))
        break
      case "int":
        d[k] = String(
          z.coerce
            .number()
            .int()
            .min(k === "children" ? 0 : 1)
            .max(1000)
            .parse(v),
        )
        break
      case "date":
        d[k] = z.iso.date().parse(v)
        break
      case "month":
        d[k] = z.iso.date().parse(v + "-01")
        break
      case "time":
        d[k] = z.iso.time().parse(v)
        break
      case "email":
        d[k] = z.email().parse(v)
        break
      case "link":
        d[k] = z.uuid().parse(v)
        break
      case "select":
        ensure(choices(t, k).includes(v), "Invalid choice")
        d[k] = v
        break
      default:
        d[k] = v
    }
  }
  return d
}
type Line = [string, bigint]
export class Ledger {
  private accounts?: Row[]
  constructor(
    public db: Store,
    public settings: Row,
    public day: string,
  ) {
    ensure(!settings.locked || day > settings.locked, "The financial period is locked")
  }
  static async open(db: Store, day?: string, request?: string) {
    const [settings] = await db.q(
      `select s.*, (select count(*) from audit_logs a where a.business_id=s.business_id and
        a.branch_id=s.branch_id and a.request=nullif($3,'')::uuid) as duplicates
       from business_settings s where s.business_id=$1::uuid and s.branch_id=$2::uuid`,
      [db.m.business, db.m.branch, request || ""],
    )
    ensure(settings.duplicates === "0", "Already submitted", 409)
    return new Ledger(db, settings, day || today(settings.timezone, settings.closing))
  }
  async account(key: string) {
    const name = methods.includes(key) && !["Cash", "UPI"].includes(key) ? "Bank" : key
    const a = (this.accounts ??= await this.db.list("accounts")).find(
      (r) => r.id === key || r.name === name,
    )
    ensure(a, "Unknown account")
    return a
  }
  async post(ref: string, name: string, lines: Line[], reverses = "") {
    const used = lines.filter(([, value]) => value !== 0n)
    ensure(used.reduce((sum, [, v]) => sum + v, 0n) === 0n, "Unbalanced entry")
    if (!used.length) return
    const entries = []
    for (const [key, value] of used) {
      const account = await this.account(key)
      entries.push({
        name: account.name,
        account: account.id,
        debit: String(value > 0n ? value : 0),
        credit: String(value < 0n ? -value : 0),
      })
    }
    const { business, branch, user } = this.db.m
    await this.db.q(
      `with entry as (
        insert into journal_entries (business_id,branch_id,created_by,ref,name,day,reverses,total)
        values ($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5,$6::date,nullif($7,'')::uuid,$8::bigint)
        returning id,business_id,branch_id,created_by,day
      )
      insert into journal_lines (business_id,branch_id,created_by,day,entry,name,account,debit,credit)
      select e.business_id,e.branch_id,e.created_by,e.day,e.id,l.name,l.account,l.debit,l.credit
      from entry e cross join jsonb_to_recordset($9::jsonb) as l(name text, account uuid, debit bigint, credit bigint)
      returning id`,
      [
        business,
        branch,
        user,
        ref,
        name,
        this.day,
        reverses,
        String(used.reduce((a, [, v]) => (v > 0n ? a + v : a), 0n)),
        JSON.stringify(entries),
      ],
    )
  }
  async reverse(ref: string) {
    for (const entry of await this.db.list("journal_entries", "ref=$3::uuid", [ref])) {
      const lines = await this.db.list("journal_lines", "entry=$3::uuid", [entry.id])
      await this.post(
        ref,
        "Reversal · " + entry.name,
        lines.map((r) => [r.account, n(r.credit) - n(r.debit)]),
        entry.id,
      )
    }
  }
  async pay(t: Table, row: Row, value: bigint, method: string, selected?: string) {
    if (value === 0n) return row
    ensure(value > 0n && n(row.paid) + value <= n(row.total), "Payment exceeds outstanding amount")
    const account = await this.account(selected || method)
    ensure(
      methods.includes(method) &&
        (!selected ||
          ["Cash", "Bank", "UPI"].includes(account.kind) ||
          ["Cash", "Bank", "UPI"].includes(account.name)),
      "Select a payment account",
    )
    const inward = t === "sales" || t === "reservations"
    const contra =
      t === "payroll"
        ? "Salaries due"
        : t === "reservations" && row.status !== "Checked out"
          ? "Guest advances"
          : inward
            ? "Customer dues"
            : "Vendor dues"
    const data = {
      ref: row.id,
      total: String(value),
      name: row.name,
      method,
      day: this.day,
      account: account.id,
      status: inward ? "Received" : "Paid",
    }
    const [p] = await this.db.q(
      `with receipt as (
        insert into payments (business_id,branch_id,created_by,ref,total,name,method,day,account,status)
        values ($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::bigint,$6,$7,$8::date,$9::uuid,$10)
        returning *
      )
      insert into payment_allocations (business_id,branch_id,created_by,payment,ref,name,total,day)
      select business_id,branch_id,created_by,id,ref,name,total,day from receipt returning payment as id`,
      [
        this.db.m.business,
        this.db.m.branch,
        this.db.m.user,
        data.ref,
        data.total,
        data.name,
        data.method,
        data.day,
        data.account,
        data.status,
      ],
    )
    if (t === "payroll")
      await this.db.add("salary_payments", {
        payment: p.id,
        run: row.id,
        employee: row.employee,
        name: row.name,
        day: this.day,
        total: data.total,
        method,
      })
    await this.post(row.id, "Payment · " + row.name, [
      [account.id, inward ? value : -value],
      [contra, inward ? -value : value],
    ])
    return this.db.update(t, row.id, { paid: String(n(row.paid) + value) })
  }
}
export async function finance(l: Ledger, t: Table, d: Row) {
  const db = l.db,
    v = n(d.total)
  if (t === "accounts") {
    const r = await db.add(t, d)
    await l.post(r.id, "Opening · " + d.name, [
      [r.id, v],
      ["Opening equity", -v],
    ])
    return r
  }
  if (t === "partners") {
    ensure(sum(await db.list(t), "share") + n(d.share) <= 10000n, "Shares exceed 100%")
    return db.add(t, d)
  }
  ensure(v > 0n, "Enter a positive amount")
  if (t === "journal_entries") {
    ensure(d.debit !== d.credit, "Choose different accounts")
    const id = crypto.randomUUID()
    await l.post(id, d.name, [
      [d.debit, v],
      [d.credit, -v],
    ])
    return { id }
  }
  const partner = await db.get("partners", d.partner)
  const r = await db.add("partner_transactions", { ...d, name: partner.name })
  await l.post(
    r.id,
    d.kind + " · " + partner.name,
    d.kind === "Investment"
      ? [
          [d.method, v],
          ["Partner capital", -v],
        ]
      : [
          ["Withdrawals", v],
          [d.method, -v],
        ],
  )
  return r
}
