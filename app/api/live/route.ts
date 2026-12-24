import { z } from "zod"
import { identity, failure, json } from "../../../lib/auth"
import { query } from "../../../lib/database"
import { members, ensure } from "../../../lib/store"
import { grantSocket } from "../../../lib/live"

export async function POST(req: Request) {
  try {
    const user = await identity(req)
    const { branch } = z.object({ branch: z.uuid() }).parse(await req.json())
    const membership = (await members(query, user)).find((b) => b.id === branch)
    ensure(membership && membership.rights.split(",").includes("view"), "No active branch access", 403)
    return json({ ticket: grantSocket(user, branch, membership.revision) })
  } catch (e) {
    return failure(e)
  }
}
