import { notifyChange } from "../../../lib/live"
import { transaction, local, query } from "../../../lib/database"
import { json, failure } from "../../../lib/auth"
import { ensure } from "../../../lib/store"
import { runRecurring } from "../../../lib/recurring"
export async function GET(req: Request) {
  try {
    const secret = process.env.CRON_SECRET
    ensure(
      !local && secret && secret.length >= 16 && req.headers.get("authorization") === "Bearer " + secret,
      "Unauthorized",
      401,
    )
    const branches = await query(
      "select distinct business_id,branch_id from recurring_expenses where status='Active'",
    )
    let generated = 0
    for (const b of branches) {
      const count = await transaction((q) => runRecurring(q, b.business_id, b.branch_id))
      if (count) notifyChange(b.branch_id)
      generated += count
    }
    return json({ branches: branches.length, generated })
  } catch (e) {
    return failure(e)
  }
}
