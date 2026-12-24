import { it, expect } from "vitest"
import { PGlite } from "@electric-sql/pglite"
import { migrations } from "../prisma/local"
import { scope, allow } from "../lib/store"
import { embedded, demoUser } from "../lib/database"
export async function database() {
  const db = new PGlite()
  await db.exec(migrations())
  return db
}
it("enforces active membership, role rights and tenant foreign keys", async () => {
  const db = await database()
  await db.exec(`insert into profiles values('${demoUser}','Test');
insert into businesses(name) values('One'),('Two');
insert into branches(business_id,name) select id,name from businesses;
insert into business_members(profile,role,business_id,branch_id) select '${demoUser}','Cashier',business_id,id from branches where name='One';`)
  const [a, b] = (await db.query<{ id: string }>("select id from branches order by name")).rows
  await embedded(db, async (q) => {
    const s = await scope(q, demoUser, a.id)
    expect(() => allow(s.m, "finance")).toThrow()
    allow(s.m, "restaurant", "create")
    await expect(scope(q, demoUser, b.id)).rejects.toThrow()
  })
  await expect(
    db.exec(
      "insert into customers(name,business_id,branch_id) select 'Wrong',business_id,'" +
        b.id +
        "' from branches where name='One'",
    ),
  ).rejects.toThrow()
  await db.exec("update business_members set active=false")
  await expect(embedded(db, (q) => scope(q, demoUser, a.id))).rejects.toThrow()
  await db.close()
}, 90000)
