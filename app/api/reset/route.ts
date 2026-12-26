import { failure, identity, json } from "../../../lib/auth"
import { transaction } from "../../../lib/database"
import { notifyChange } from "../../../lib/live"
import { resetBranch, resetInput } from "../../../lib/reset"

export async function POST(req: Request) {
  try {
    const user = await identity(req)
    const input = resetInput.parse(await req.json())
    const result = await transaction((q) => resetBranch(q, user, input))
    if (result.branch) {
      notifyChange(input.branch)
      notifyChange(result.branch)
    }
    return json(result)
  } catch (e) {
    return failure(e)
  }
}
