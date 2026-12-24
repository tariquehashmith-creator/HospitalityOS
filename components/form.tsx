import { useEffect, useState } from "react"
import Image from "next/image"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { Button } from "./ui/button"
import { request, titleFor, type Context, type Dialog } from "./shared"
import { fields, label, choices, typeOf, relation, decimal, inr } from "../lib/spec"
import type { Row } from "../lib/store"
import { due, columns, display, sumBy } from "../lib/reports"
import { download } from "./download"
function Lookup({
  options,
  k,
  initial,
  required,
}: {
  options: Row[]
  k: string
  initial: string
  required: boolean
}) {
  const [value, set] = useState(initial)
  const [query, search] = useState("")
  return (
    <div>
      {options.length > 5 && (
        <input
          type="search"
          placeholder="Filter options…"
          value={query}
          onChange={(e) => {
            search(e.target.value)
            set("")
          }}
        />
      )}
      <select name={k} value={value} required={required} onChange={(e) => set(e.target.value)}>
        <option value="">{options.length ? "Select " + label(k) : "No records available"}</option>
        {options
          .filter((r) => r.name.toLowerCase().includes(query.toLowerCase()))
          .map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} {r.code || r.mobile || r.arrival}
            </option>
          ))}
      </select>
    </div>
  )
}
export function Editor({
  ctx,
  dialog,
  done,
  cancel,
}: {
  ctx: Context
  dialog: Dialog
  done: (branch?: string) => void
  cancel?: () => void
}) {
  const { data, day, branch } = ctx,
    { table: t, row: r, action: a } = dialog
  const form =
    a === "pay" ? "payment" : a === "role" ? "userRole" : ["refund", "lock"].includes(a) ? a : t
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<Row>()

  const [key] = useState(() => crypto.randomUUID())
  const [error, set] = useState("")
  const defaults: Row = {
    day,
    period: day.slice(0, 7),
    arrival: day,
    departure: new Date(Date.parse(day) + 86400000).toISOString().slice(0, 10),
    joined: day,
    adults: "1",
    children: "0",
    location: "Kitchen",
    capacity: "2",
    timezone: "Asia/Kolkata",
    second: "UPI",
  }
  const confirmation = !["create", "edit", "pay", "refund", "role", "lock"].includes(a)
  return (
    <form
      onSubmit={handleSubmit(async (_, event) => {
        try {
          set("")
          const values = Object.fromEntries(new FormData(event!.target as HTMLFormElement))
          const result = await request("work", {
            table: t,
            id: a === "create" ? undefined : r?.id,
            action: a,
            values,
            branch: branch || undefined,
            request: key,
          })
          toast.success("Saved successfully")
          done(result.branch)
        } catch (e) {
          set((e as Error).message)
        }
      })}
    >
      <div className={cancel ? "entryFields" : undefined}>
        {confirmation ? (
          <p>
            Confirm {label(a).toLowerCase()} for <b>{r?.name}</b>?{" "}
            {a === "checkout" &&
              r?.deposit !== "0" &&
              "The security deposit will be recorded as returned."}
          </p>
        ) : (
          <div className="fields">
            {fields[form]?.split(" ").map((field) => {
              const k = field.replace("?", ""),
                required = !field.endsWith("?"),
                type = typeOf(form, k)
              let value = r?.[k] || defaults[k] || ""
              if (type === "number") value = r?.[k] ? decimal(r[k]) : required ? "0" : ""
              if (a === "pay" || a === "refund")
                value =
                  k === "total" ? decimal(a === "pay" ? due(r!).toString() : r!.paid) : defaults[k] || ""
              if (type === "month") value = value.slice(0, 7)
              if (type === "time") value = value.slice(0, 5)
              const title =
                k === "notes" && t === "reservations"
                  ? "Special requests"
                  : k === "method" && t === "stock_movements"
                    ? "Return refund method"
                    : k === "name" && t === "sales"
                      ? "Item or description"
                      : k === "name" && t === "rooms"
                        ? "Room number"
                        : k === "name" && t === "purchases"
                          ? "Invoice number"
                          : k === "name" && t === "onboard"
                            ? "Business name"
                            : k === "name" && t === "branch"
                              ? "Branch name"
                              : k === "total" && t === "accounts"
                                ? "Opening balance"
                                : k === "total" && t === "daily_closings"
                                  ? "Cash counted"
                                  : label(k)
              let options = data[relation(form, k)] || []
              if (k === "account" && !ctx.can("finance")) return null
              if (k === "account")
                options = options.filter(
                  (o) =>
                    ["Bank", "Cash", "UPI"].includes(o.name) || ["Bank", "Cash", "UPI"].includes(o.kind),
                )
              if (k === "booking") options = options.filter((o) => o.status === "Occupied")
              const props = { ...register(k), required, defaultValue: value }
              return (
                <label key={k}>
                  {title}
                  {required ? " *" : ""}
                  {type === "link" ? (
                    <Lookup options={options} k={k} initial={value} required={required} />
                  ) : type === "select" ? (
                    <select {...props}>
                      {choices(form, k)
                        .filter((v) => v !== "Room account" || ctx.can("hotel"))
                        .map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                    </select>
                  ) : k === "notes" ? (
                    <textarea {...props} />
                  ) : (
                    <input
                      {...props}
                      type={type === "int" ? "number" : type}
                      min={type === "number" || type === "int" ? 0 : undefined}
                      step={type === "number" ? "0.01" : undefined}
                      maxLength={200}
                    />
                  )}
                </label>
              )
            })}
          </div>
        )}
        {t === "sales" && (
          <p>
            Enter amounts in ₹. Leave tax blank to apply branch GST. For credit, select a customer. Room
            transfers require zero payment.
          </p>
        )}
        {t === "expenses" && a === "create" && <p>Payments post when this expense is approved.</p>}
        {error && <p role="alert">{error}</p>}
      </div>
      <div className={cancel ? "panelButtons" : undefined}>
        {cancel && (
          <Button type="button" variant="outline" disabled={isSubmitting} onClick={cancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" className={cancel ? undefined : "mt-5 w-full"} disabled={isSubmitting}>
          {isSubmitting
            ? "Saving…"
            : confirmation
              ? "Confirm"
              : a === "create"
                ? "Save " + titleFor(t)
                : "Save changes"}
        </Button>
      </div>
    </form>
  )
}
function ProfilePhoto({ branch, id }: { branch: string; id: string }) {
  const [src, setSrc] = useState("")
  useEffect(() => {
    let active = true
    const form = new FormData()
    form.set("id", id)
    form.set("branch", branch)
    form.set("open", "preview")
    request("document", form)
      .then((result) => {
        if (active) setSrc(result.url)
      })
      .catch(() => {
        if (active) toast.error("Photo unavailable")
      })
    return () => {
      active = false
    }
  }, [branch, id])
  return src ? (
    <Image
      src={src}
      unoptimized
      width={96}
      height={96}
      alt="Employee profile"
      className="my-3 size-24 rounded-full object-cover"
    />
  ) : null
}
export function Detail({ ctx, t, r }: { ctx: Context; t: string; r: Row }) {
  const { data, can, open, branch, local, refresh } = ctx
  const actions: string[] = []
  const photo =
    t === "employees" && data.files?.find((f) => f.ref === r.id && f.status === "Profile photo")
  const is = (...v: string[]) => v.includes(t)
  if (
    can("edit") &&
    (["customers", "guests", "employees", "attendance", "suppliers", "recurring_expenses"].includes(t) ||
      (t === "rooms" && can("hotel") && r.status !== "Occupied") ||
      (t === "expenses" && r.status === "Pending") ||
      (t === "payroll" && ["Pending", "Rejected"].includes(r.status)) ||
      (t === "reservations" && r.status === "Reserved") ||
      (t === "business_settings" && can("settings")))
  )
    actions.push("edit")
  if (t === "recurring_expenses" && can("edit")) actions.push(r.status === "Active" ? "pause" : "resume")
  if (t === "reservations" && can("edit")) {
    if (r.status === "Reserved") actions.push("checkin")
    if (r.status === "Occupied") actions.push("checkout")
  }
  if (r.status === "Pending" && can("approve")) actions.push("approve", "reject")
  if (
    can("create") &&
    is("sales", "expenses", "reservations", "payroll", "purchases") &&
    ["Posted", "Approved", "Locked", "Checked out", "Reserved", "Occupied"].includes(r.status) &&
    due(r) > 0n
  )
    actions.push("pay")
  if (t === "sales" && can("cancel") && r.status === "Posted" && BigInt(r.paid) > 0n)
    actions.push("refund")
  if (
    can("cancel") &&
    ((t === "sales" && r.status === "Posted") ||
      (t === "expenses" && ["Pending", "Approved"].includes(r.status)) ||
      (t === "reservations" && r.status === "Reserved"))
  )
    actions.push("cancel")
  if (t === "users" && can("manage")) actions.push("role", "toggle")
  if (t === "business_settings" && can("settings")) actions.push("lock")
  const related: Row[] = []
  for (const [table, key] of Object.entries({
    payments: "ref",
    refunds: "sale",
    room_charges: "booking",

    attendance: "employee",
    payroll: "employee",
    salary_advances: "employee",
    salary_payments: "employee",
    leave_requests: "employee",
    stock_movements: "product",
    audit_logs: "ref",
    sale_items: "sale",
    purchase_items: "purchase",
  })) {
    for (const item of data[table] || [])
      if (item[key] === r.id)
        related.push({
          name: label(table) + " · " + item.name + (table === "payments" ? " · " + item.method : ""),
          day: item.day,
          status: item.status,
          total: item.total,
        })
  }
  if (t === "recurring_expenses")
    for (const e of data.expenses || []) if (e.recurring === r.id) related.push(e)
  const cols = columns([r], t).filter((k) => r[k] !== "")
  const details = cols.map((k) => [
    k === "paid" ? "Paid" : t === "payroll" && k === "overtime" ? "Overtime pay" : label(k),
    display(data, t, k, r[k]),
  ])
  if (t === "suppliers") {
    const bills = [...(data.purchases || []), ...(data.expenses || [])].filter(
      (b) => b.supplier === r.id && ["Posted", "Approved"].includes(b.status),
    )
    details.push(["Balance due", inr(sumBy(bills) - sumBy(bills, "paid"))])
    for (const p of data.payments.filter((p) => bills.some((b) => b.id === p.ref)))
      related.push({ name: p.name + " · " + p.method, day: p.day, status: p.status, total: p.total })
  }
  if (t === "guests")
    for (const b of data.reservations.filter((b) => b.guest === r.id))
      related.push({ name: b.name, day: b.arrival, status: b.status, total: b.total })
  if (t === "payroll") {
    const older = data.payroll.filter(
      (p) => p.employee === r.employee && p.period < r.period && p.status === "Locked",
    )
    const past = sumBy(older) - sumBy(older, "paid")
    details.push(["Previous unpaid", inr(past)], ["Total including previous", inr(past + due(r))])
  }
  if (t === "reservations" || t === "sales")
    for (const item of related.filter(
      (x) => x.name.startsWith("Room charges") || x.name.startsWith("Sale items"),
    ))
      details.push([item.name, inr(item.total)])
  if (is("payroll", "sales", "expenses", "reservations", "purchases") && r.status !== "Transferred")
    details.push(["Outstanding", inr(due(r))])
  if (t === "employees") {
    const advances = data.salary_advances.filter((a) => a.employee === r.id)
    details.push(["Advances issued", inr(sumBy(advances))])
    const pay = data.payroll.filter((p) => p.employee === r.id && p.status === "Locked")
    details.push(
      ["Earned", inr(sumBy(pay, "gross"))],
      ["Salary paid", inr(sumBy(pay, "paid"))],
      ["Advances recovered", inr(sumBy(pay, "recovery"))],
      ["Outstanding salary", inr(sumBy(pay) - sumBy(pay, "paid"))],
    )
  }
  async function file(id: string, upload?: File, profile = false) {
    const f = new FormData()
    f.set("branch", branch)
    f.set("id", id)
    f.set("table", t)
    if (profile) f.set("photo", "yes")
    if (upload) f.set("file", upload)
    else f.set("open", "yes")
    try {
      const result = await request("document", f)
      if (result.url) location.assign(result.url)
      else {
        toast.success("Uploaded")
        refresh()
      }
    } catch (e) {
      toast.error((e as Error).message)
    }
  }
  return (
    <>
      <div className="actions">
        {actions.map((a) => (
          <Button
            key={a}
            size="sm"
            variant={a === "cancel" || a === "reject" ? "outline" : "default"}
            onClick={() => open(t, r, a)}
          >
            {(
              {
                checkin: "Check in",
                checkout: "Check out",
                toggle: "Toggle active",
                role: "Change role",
                lock: "Lock through date",
                pay: "Record payment",
              } as Row
            )[a] || label(a)}
          </Button>
        ))}
        {can("export") && (
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              download(
                branch,
                t === "payroll"
                  ? "Salary slip"
                  : t === "sales"
                    ? "Receipt"
                    : t === "reservations"
                      ? "Guest invoice"
                      : label(t),
                ["Field", "Value"],
                [["Business", data.business_settings[0].name], ...details],
                "pdf",
              )
            }
          >
            PDF
          </Button>
        )}
      </div>
      {photo && <ProfilePhoto key={photo.id} branch={branch} id={photo.id} />}
      <dl>
        {details.map(([k, v], i) => (
          <div key={i}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {!local && t === "employees" && can("create") && (
        <label>
          {photo ? "Replace profile photograph" : "Upload profile photograph"}
          <input
            type="file"
            accept="image/jpeg,image/png"
            onChange={(e) => {
              const image = e.target.files?.[0]
              if (image) void file(r.id, image, true)
            }}
          />
        </label>
      )}
      {!local && can("create") && is("employees", "expenses", "purchases", "guests") && (
        <label>
          {t === "guests"
            ? "Attach identification document"
            : t === "employees"
              ? "Attach employee document"
              : t === "purchases"
                ? "Attach purchase invoice"
                : "Attach bill or receipt"}
          <input
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            onChange={(e) => {
              if (e.target.files?.[0]) file(r.id, e.target.files[0])
            }}
          />
        </label>
      )}
      {!local && can("create") && is("expenses", "purchases", "employees") && (
        <label className="mt-3">
          Take a photo
          <input
            type="file"
            capture="environment"
            accept="image/jpeg,image/png"
            onChange={(e) => {
              if (e.target.files?.[0]) file(r.id, e.target.files[0])
            }}
          />
        </label>
      )}
      {data.files
        ?.filter((f) => f.ref === r.id)
        .map((f) => (
          <button className="link block" key={f.id} onClick={() => file(f.id)}>
            {f.status && f.status !== "Active" ? f.status + " · " : ""}
            {f.name}
          </button>
        ))}
      {!!data.journal_entries?.length && (
        <section className="mt-5">
          <h3>Journal history</h3>
          {data.journal_entries.map((entry) => (
            <div key={entry.id} className="mt-3">
              <strong>
                {entry.day} · {entry.name}
              </strong>
              {data.journal_lines
                .filter((line) => line.entry === entry.id)
                .map((line) => (
                  <div key={line.id} className="between">
                    <span>{line.name}</span>
                    <span>
                      {line.debit !== "0" ? "Debit " + inr(line.debit) : "Credit " + inr(line.credit)}
                    </span>
                  </div>
                ))}
            </div>
          ))}
        </section>
      )}
      {related.length > 0 && (
        <>
          <h3>History</h3>
          {related
            .sort((a, b) => b.day.localeCompare(a.day))
            .map((h, i) => (
              <p key={i}>
                {h.day} · {h.name} · {h.status} {h.total !== "0" && inr(h.total)}
              </p>
            ))}
        </>
      )}
    </>
  )
}
