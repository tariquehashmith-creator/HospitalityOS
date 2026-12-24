import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "../generated/prisma/client"
import { ensure, type Query, type Row } from "./store"
import type { PGlite } from "@electric-sql/pglite"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"

function connectionOptions(connectionString: string) {
  const url = new URL(connectionString)
  if (!url.hostname.endsWith(".pooler.supabase.com") && !url.hostname.endsWith(".supabase.co")) {
    return { connectionString, max: 3 }
  }
  // pg gives URL TLS parameters priority over explicit certificate settings.
  for (const key of ["ssl", "sslmode", "sslcert", "sslkey", "sslrootcert"]) url.searchParams.delete(key)
  return {
    connectionString: url.toString(),
    max: 3,
    idleTimeoutMillis: 90000,
    ssl: {
      ca: readFileSync(resolve(process.cwd(), "supabase/prod-ca-2021.crt"), "utf8"),
      rejectUnauthorized: true,
    },
  }
}

export const local =
  process.env.NODE_ENV === "development" &&
  !process.env.VERCEL &&
  !process.env.DATABASE_URL &&
  !process.env.NEXT_PUBLIC_SUPABASE_URL
export const demoUser = "00000000-0000-4000-8000-000000000001"
const state = globalThis as typeof globalThis & {
  client?: PrismaClient
  devDatabaseV2?: Promise<PGlite>
}
export function normalize(rows: Record<string, unknown>[]): Row[] {
  return rows.map((row) =>
    Object.fromEntries(
      Object.entries(row).map(([k, v]) => [
        k,
        v instanceof Date && k.endsWith("_time")
          ? v.toISOString().slice(11, 19)
          : v instanceof Date
            ? v.toISOString().slice(0, k.endsWith("_at") || k.startsWith("checked_") ? 24 : 10)
            : String(v ?? ""),
      ]),
    ),
  )
}
export async function embedded<T>(db: PGlite, fn: (q: Query) => Promise<T>) {
  return db.transaction(async (tx) =>
    fn(async (sql, values) => normalize((await tx.query<Record<string, unknown>>(sql, values)).rows)),
  )
}
async function development() {
  const { PGlite } = await import("@electric-sql/pglite")
  const { migrations } = await import("../prisma/local")
  const db = new PGlite()
  await db.exec(migrations())
  const { seed } = await import("../prisma/seed")
  await embedded(db, (q) => seed(q, demoUser))
  return db
}
function client() {
  ensure(process.env.DATABASE_URL, "Configure the database", 503)
  return (state.client ??= new PrismaClient({
    adapter: new PrismaPg(connectionOptions(process.env.DATABASE_URL)),
  }))
}
// Single statements are already atomic.
export const query: Query = async (sql, values = []) => {
  if (local) return transaction((q) => q(sql, values))
  return normalize(await client().$queryRawUnsafe<Record<string, unknown>[]>(sql, ...values))
}
export async function transaction<T>(fn: (q: Query) => Promise<T>) {
  if (local) return embedded(await (state.devDatabaseV2 ??= development()), fn)
  return client().$transaction(
    async (tx) =>
      fn(async (sql, values = []) =>
        normalize(await tx.$queryRawUnsafe<Record<string, unknown>[]>(sql, ...values)),
      ),
    { maxWait: 15000, timeout: 45000 },
  )
}
