import { identity, failure } from "../../../lib/auth"
import { transaction } from "../../../lib/database"
import { allow, scope } from "../../../lib/store"
import { z } from "zod"
import { render } from "../../../lib/render"
export async function POST(req: Request) {
  try {
    const user = await identity(req)
    const { branch, kind, title, headers, rows } = z
      .object({
        branch: z.uuid(),
        kind: z.enum(["pdf", "xlsx"]),
        title: z.string().max(100),
        headers: z.array(z.string().max(60)).max(50),
        rows: z.array(z.array(z.string().max(2500)).max(50)).max(5000),
      })
      .parse(await req.json())
    await transaction(async (q) => allow((await scope(q, user, branch)).m, "export"))
    return new Response(new Uint8Array(await render(title, headers, rows, kind)), {
      headers: {
        "Content-Type":
          kind === "pdf"
            ? "application/pdf"
            : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Cache-Control": "private,no-store",
        "Content-Disposition": "attachment",
      },
    })
  } catch (e) {
    return failure(e)
  }
}
