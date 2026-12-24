import { it, expect } from "vitest"
import { PGlite } from "@electric-sql/pglite"
import { migrations } from "../prisma/local"
import { embedded, demoUser } from "../lib/database"
import { seed } from "../prisma/seed"
import { scope, members } from "../lib/store"
import { mutate } from "../lib/mutate"
import { sum } from "../lib/finance"
import { today } from "../lib/spec"
it("posts sample operations, balances journals and prevents duplicate sales", async () => {
  const db = new PGlite()
  await db.exec(migrations())
  await embedded(db, (q) => seed(q, demoUser))
  await embedded(db, async (q) => {
    const s = await scope(q, demoUser, (await members(q, demoUser))[0].id, true)
    const lines = await s.list("journal_lines")
    expect(sum(lines, "debit")).toBe(sum(lines, "credit"))
    expect(sum(lines, "credit")).toBeGreaterThan(0n)
    await expect(
      mutate(
        s,
        "sales",
        "create",
        {
          day: today(),
          channel: "Consolidated",
          subtotal: "200",
          discount: "0",
          paid: "200",
          method: "Cash",
          split: "0",
          second: "UPI",
        },
        "",
        crypto.randomUUID(),
      ),
    ).rejects.toThrow(/individual/)
  })
  await db.close()
}, 120000)
