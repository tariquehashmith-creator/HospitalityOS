import type { Data } from "../lib/spec"
import type { Row } from "../lib/store"
export type Dialog = { table: string; action: string; row?: Row; title?: string }
export type Open = (t: string, r?: Row, a?: string, title?: string) => void
export type Context = {
  data: Data
  day: string
  period: string[]
  open: Open
  can: (p: string) => boolean
  local: boolean
  branch: string
  historyPage?: { total: number; page: number; load: (index?: number) => void }
  refresh: () => void
}
export async function request(path: string, body?: FormData | object) {
  const res = await fetch(
    "/api/" + path,
    body
      ? { method: "POST", body: body instanceof FormData ? body : JSON.stringify(body) }
      : { cache: "no-store" },
  )
  const data = await res.json()
  if (!res.ok) throw Object.assign(new Error(data.message), { status: res.status })
  return data
}
export const titleFor = (table: string) =>
  (
    ({
      sales: "sale",
      room_charges: "room charge",
      housekeeping_tasks: "housekeeping update",
      expense_categories: "expense category",
      product_categories: "product category",
      payroll: "payroll",
      stock_movements: "stock movement",
      daily_closings: "cash closing",
      attendance: "attendance",
      journal_entries: "journal entry",
      users: "user",
      preferences: "setting",
      branch: "branch",
    }) as Row
  )[table] || table.replaceAll("_", " ").replace(/s$/, "")
