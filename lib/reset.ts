import { createHash, randomUUID } from "node:crypto"
import { z } from "zod"
import { setup } from "./setup"
import { allow, ensure, scope, type Query, type Table } from "./store"

const groups = {
  "Sales and customers": ["sales", "sale_items", "customers", "daily_closings"],
  "Rooms, guests and bookings": [
    "rooms",
    "room_types",
    "guests",
    "reservations",
    "room_charges",
    "housekeeping_tasks",
  ],
  "Expenses and suppliers": ["expenses", "recurring_expenses", "suppliers"],
  "Staff and payroll": [
    "employees",
    "employee_documents",
    "shifts",
    "attendance",
    "leave_requests",
    "payroll",
    "payroll_items",
    "salary_advances",
    "salary_payments",
  ],
  "Inventory and purchases": [
    "product_categories",
    "products",
    "purchases",
    "purchase_items",
    "stock_movements",
  ],
  "Payments and accounting": [
    "partners",
    "partner_transactions",
    "payments",
    "payment_allocations",
    "refunds",
    "journal_entries",
    "journal_lines",
  ],
  "Files, notifications and audit logs": ["attachments", "notifications", "audit_logs"],
} satisfies Record<string, Table[]>

// Only the fixed table names above enter the query. Return counts, never the records.
const counts = Object.values(groups)
  .map(
    (tables, index) =>
      tables
        .map(
          (table) => `(select count(*) from ${table} where business_id=$1::uuid and branch_id=$2::uuid)`,
        )
        .join(" + ") +
      " as n" +
      index,
  )
  .join(", ")

export const resetInput = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("preview"), branch: z.uuid() }),
  z.strictObject({
    action: z.literal("reset"),
    branch: z.uuid(),
    confirmation: z.string().max(512),
    revision: z.string().length(64),
    acknowledged: z.literal(true),
  }),
])

// Run inside a single transaction, using the same branch lock as ordinary writes and cron.
export async function resetBranch(q: Query, user: string, input: z.infer<typeof resetInput>) {
  const old = await scope(q, user, input.branch, true)
  const { business, branch, role } = old.m
  ensure(
    role === "Owner" || role === "Super Admin",
    "Only a branch owner or super admin can reset data.",
    403,
  )
  allow(old.m, "manage", "settings")
  const keys = [business, branch]
  const [row] = await q(
    `select b.name, c.changed_at::text as revision, ${counts}
     from branches b left join changes c on c.business_id=b.business_id and c.branch_id=b.id
     where b.business_id=$1::uuid and b.id=$2::uuid`,
    keys,
  )
  const revision = createHash("sha256")
    .update(JSON.stringify([business, branch, user, row]))
    .digest("hex")
  const confirmation = "RESET " + row.name
  if (input.action === "preview") {
    return {
      revision,
      confirmation,
      totals: Object.keys(groups).map((label, i) => ({ label, count: Number(row["n" + i]) })),
    }
  }
  ensure(input.acknowledged && input.confirmation === confirmation, "Type the exact confirmation phrase.")
  ensure(
    input.revision === revision,
    "Branch data changed. Close this panel and review the latest counts.",
    409,
  )
  const [settings] = await old.list("business_settings")
  ensure(settings, "Business settings unavailable.", 409)
  // A new branch ID keeps immutable history intact and rejects stale writes from other tabs.
  await q("update branches set name=$3 where business_id=$1::uuid and id=$2::uuid returning id", [
    ...keys,
    row.name + " (archived " + branch + ")",
  ])
  const fresh = await setup(q, user, settings.name, row.name, business)
  const next = fresh.m.branch
  await q(
    `update business_settings s set timezone=o.timezone, closing=o.closing, prefix=o.prefix,
       gst=o.gst, policy=o.policy
     from business_settings o where o.business_id=$1::uuid and o.branch_id=$2::uuid
       and s.business_id=o.business_id and s.branch_id=$3::uuid returning s.id`,
    [...keys, next],
  )
  await q(
    `insert into business_members(business_id,branch_id,profile,role,active)
     select business_id,$3::uuid,profile,role,active from business_members
     where business_id=$1::uuid and branch_id=$2::uuid
     on conflict(profile,branch_id) do update set role=excluded.role, active=excluded.active returning id`,
    [...keys, next],
  )
  await q(
    "update recurring_expenses set status='Paused' where business_id=$1::uuid and branch_id=$2::uuid and status='Active' returning id",
    keys,
  )
  await q(
    "update business_members set active=false where business_id=$1::uuid and branch_id=$2::uuid returning id",
    keys,
  )
  await old.log(randomUUID(), "Branch archived during data reset", next)
  await fresh.log(randomUUID(), "Branch data reset", branch)
  return { branch: next }
}
export type ResetPreview = Extract<Awaited<ReturnType<typeof resetBranch>>, { revision: string }>
