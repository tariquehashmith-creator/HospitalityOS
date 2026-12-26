import { expect, it } from "vitest"
import { PGlite } from "@electric-sql/pglite"
import { migrations } from "../prisma/local"
import { seed } from "../prisma/seed"
import { demoUser, embedded } from "../lib/database"
import { members, scope } from "../lib/store"
import { setup } from "../lib/setup"
import { resetBranch, resetInput } from "../lib/reset"
import { runRecurring } from "../lib/recurring"

it("archives one branch atomically, preserves access and rejects stale resets", async () => {
  const db = new PGlite()
  const cashier = crypto.randomUUID(),
    inactive = crypto.randomUUID()
  try {
    await db.exec(migrations())
    const { branch, other, business } = await embedded(db, async (q) => {
      await seed(q, demoUser)
      const [row] = await members(q, demoUser)
      const store = await scope(q, demoUser, row.id)
      const second = await setup(q, demoUser, row.business, "Other", row.business_id)
      await second.add("customers", { name: "Keep" })
      await q("insert into profiles values($1::uuid,'Cashier'),($2::uuid,'Inactive') returning id", [
        cashier,
        inactive,
      ])
      await q(
        `insert into business_members(business_id,branch_id,profile,role,active) values
        ($1::uuid,$2::uuid,$3::uuid,'Cashier',true),($1::uuid,$2::uuid,$4::uuid,'Owner',false) returning id`,
        [row.business_id, row.id, cashier, inactive],
      )
      const [settings] = await store.list("business_settings")
      await store.update("business_settings", settings.id, { prefix: "TEST", locked: "2025-01-01" })
      await store.add("recurring_expenses", {
        name: "Rent",
        total: "500",
        category: (await store.list("expense_categories"))[0].id,
        frequency: "Daily",
      })
      return { branch: row.id, other: second.m.branch, business: row.business_id }
    })
    const view = (user = demoUser) =>
      embedded(db, (q) => resetBranch(q, user, { action: "preview", branch }))
    await expect(view(cashier)).rejects.toMatchObject({ status: 403 })
    await expect(view(inactive)).rejects.toMatchObject({ status: 403 })
    const first = await view()
    expect(first.totals?.some((item) => item.count > 0)).toBe(true)
    const input = resetInput.parse({
      branch,
      action: "reset",
      confirmation: "RESET Indiranagar",
      acknowledged: true,
      revision: first.revision,
    })
    expect(resetInput.safeParse({ ...input, acknowledged: false }).success).toBe(false)
    await expect(
      embedded(db, (q) =>
        resetBranch(q, demoUser, resetInput.parse({ ...input, confirmation: "RESET Other" })),
      ),
    ).rejects.toThrow("exact")
    await embedded(db, async (q) =>
      (await scope(q, demoUser, branch)).log(crypto.randomUUID(), "Changed"),
    )
    await expect(embedded(db, (q) => resetBranch(q, demoUser, input))).rejects.toMatchObject({
      status: 409,
    })
    const reviewed = resetInput.parse({ ...input, revision: (await view()).revision })
    await expect(
      embedded(db, async (q) => {
        await resetBranch(q, demoUser, reviewed)
        throw new Error("Simulate rollback")
      }),
    ).rejects.toThrow("Simulate rollback")
    const result = await embedded(db, (q) => resetBranch(q, demoUser, reviewed))
    expect(result.branch).toBeTruthy()
    await expect(embedded(db, (q) => resetBranch(q, demoUser, reviewed))).rejects.toMatchObject({
      status: 403,
    })
    await embedded(db, async (q) => {
      const fresh = await scope(q, demoUser, result.branch!)
      expect(fresh.m.business).toBe(business)
      expect((await members(q, demoUser)).map((b) => b.branch)).toEqual(["Indiranagar", "Other"])
      expect((await scope(q, cashier, result.branch!)).m.role).toBe("Cashier")
      expect(await members(q, inactive)).toHaveLength(0)
      expect(await fresh.list("sales")).toHaveLength(0)
      expect(await fresh.list("journal_entries")).toHaveLength(0)
      expect((await fresh.list("accounts")).length).toBeGreaterThan(0)
      expect((await fresh.list("business_settings"))[0]).toMatchObject({ prefix: "TEST", locked: "" })
      expect((await (await scope(q, demoUser, other)).list("customers"))[0].name).toBe("Keep")
      expect(
        (await q("select id from journal_entries where branch_id=$1::uuid", [branch])).length,
      ).toBeGreaterThan(0)
      expect(
        await q("select id from recurring_expenses where branch_id=$1::uuid and status='Active'", [
          branch,
        ]),
      ).toHaveLength(0)
      expect(await runRecurring(q, business, branch, "2030-02-01")).toBe(0)
    })
  } finally {
    await db.close()
  }
}, 120000)
