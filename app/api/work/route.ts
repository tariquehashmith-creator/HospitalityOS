import { notifyChange, socketEnabled } from "../../../lib/live"
import { z } from "zod"
import { admin, identity, json, failure, supabase } from "../../../lib/auth"
import { transaction, local, query } from "../../../lib/database"
import { allow, ensure, scope, resources, type Table, type Row } from "../../../lib/store"
import { workspace } from "../../../lib/workspace"
import { clean } from "../../../lib/finance"
import { mutate } from "../../../lib/mutate"
import { setup } from "../../../lib/setup"
export async function GET(req: Request) {
  try {
    const user = await identity(req)
    const result = await workspace(query, user, new URL(req.url).searchParams)
    const token = local
      ? undefined
      : (await (await supabase()).auth.getSession()).data.session?.access_token
    return json({ ...result, local, token, sockets: socketEnabled() })
  } catch (e) {
    return failure(e)
  }
}
const payload = z.object({
  branch: z.uuid().optional(),
  id: z.uuid().optional(),
  request: z.uuid(),
  action: z.string().max(24),
  table: z.string().max(40),
  values: z.record(z.string(), z.string().max(2000)),
})
export async function POST(req: Request) {
  try {
    const user = await identity(req)
    const { branch, id = "", request, action, table, values } = payload.parse(await req.json())
    let affectedUser: string | undefined
    let otherBranches: Row[] = []
    const result = await transaction(async (q) => {
      if (table === "onboard") {
        const d = clean(table, values)
        ensure(
          !(await q("select id from business_members where profile=$1::uuid", [user])).length,
          "Contact your business administrator",
          403,
        )
        return { branch: (await setup(q, user, d.name, d.branch)).m.branch }
      }
      const db = await scope(q, user, branch || "", true)
      if (action === "batch") {
        allow(db.m, "private", "create")
        ensure(table === "attendance" || table === "payroll", "Unknown operation")
        const pay = table === "payroll"
        const day = z.iso.date().parse(pay ? values.date + "-01" : values.date)
        const staff = await db.list("employees", "status='Active'")
        const current = await db.list(table, (pay ? "period" : "day") + "=$3::date", [day])
        const pending = staff.filter((e) => !current.some((r) => r.employee === e.id))
        ensure(pending.length, "All employees already have records")
        for (const employee of pending) {
          const d: Row = pay
            ? {
                period: values.date,
                employee: employee.id,
                bonus: "0",
                incentives: "0",
                allowances: "0",
                deductions: "0",
                recovery: "0",
              }
            : { day, status: values.status, employee: employee.id, overtime: "0" }
          await mutate(db, table, "create", d, "", crypto.randomUUID())
        }
        await db.log(request, "Batch " + table)
        return { count: pending.length }
      }
      if (table === "new_business") {
        allow(db.m, "settings")
        const d = clean("onboard", values)
        return { branch: (await setup(q, user, d.name, d.branch)).m.branch }
      }
      if (table === "branch") {
        allow(db.m, "settings")
        return {
          branch: (
            await setup(
              q,
              user,
              (await db.list("business_settings"))[0].name,
              clean(table, values).name,
              db.m.business,
            )
          ).m.branch,
        }
      }
      if (table === "profile") {
        await q("update profiles set name=$1 where id=$2::uuid returning id", [
          clean(table, values).name,
          user,
        ])
        otherBranches = await q(
          `insert into changes(business_id,branch_id)
          select business_id,branch_id from business_members where profile=$1::uuid and branch_id<>$2::uuid and active
          on conflict(branch_id) do update set changed_at=clock_timestamp() returning branch_id`,
          [user, db.m.branch],
        )
      } else if (table === "users") {
        allow(db.m, "manage")
        const keys = [db.m.business, db.m.branch]
        if (action === "create") {
          ensure(!local, "Configure Supabase to send invitations")
          const d = clean("users", values)
          ensure(d.role !== "Super Admin" || db.m.role === "Super Admin", "Cannot assign this role", 403)
          const invite = await admin().auth.admin.inviteUserByEmail(d.email, {
            redirectTo: process.env.NEXT_PUBLIC_APP_URL,
          })
          ensure(invite.data.user, "Could not send invite. Check the address and Auth configuration.")
          const uid = invite.data.user.id
          affectedUser = uid
          await q("insert into profiles values($1::uuid,$2) on conflict(id) do nothing returning id", [
            uid,
            d.email,
          ])
          await q(
            "insert into business_members(business_id,branch_id,profile,role) values($1::uuid,$2::uuid,$3::uuid,$4) returning id",
            [...keys, uid, d.role],
          )
        } else {
          const change = action === "role"
          const role = change ? clean("userRole", values).role : ""
          ensure(role !== "Super Admin" && ["role", "toggle"].includes(action), "Invalid change")
          const updated = await q(
            "update business_members set " +
              (change ? "role=$5" : "active=not active") +
              " where business_id=$1::uuid and branch_id=$2::uuid and id=$3::uuid and profile<>$4::uuid and role<>'Super Admin' returning profile",
            [...keys, id, user, ...(change ? [role] : [])],
          )
          ensure(updated.length, "Cannot modify this member")
          affectedUser = updated[0].profile
        }
      } else {
        return mutate(db, z.enum(resources).parse(table) as Table, action, values as Row, id, request)
      }
      await db.log(request, action + " " + table, id)
      return {}
    })
    const personal = ["profile", "new_business", "branch", "onboard"].includes(table)
    notifyChange(
      table === "onboard" && "branch" in result ? result.branch : branch,
      personal ? user : affectedUser,
      table === "users" && action !== "create",
    )
    for (const other of otherBranches) notifyChange(other.branch_id)
    return json(result)
  } catch (e) {
    return failure(e)
  }
}
