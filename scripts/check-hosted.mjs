import "dotenv/config"
import { createClient } from "@supabase/supabase-js"
import { query, local } from "../lib/database.ts"
const failed = []
function check(name, ok) {
  console.log(ok ? "PASS" : "REVIEW", name)
  if (!ok) failed.push(name)
}
async function inspect() {
  if (local) throw Error("Missing credentials")
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const opts = { auth: { persistSession: false, autoRefreshToken: false } }
  const pub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  const api = createClient(url, process.env.SUPABASE_SECRET_KEY, opts)
  const anon = createClient(url, pub, opts)
  const settings = await fetch(url + "/auth/v1/settings", { headers: { apikey: pub } })
  if (!settings.ok) throw Error("Auth settings")
  const auth = await settings.json()
  check("Email login enabled", auth.external?.email === true)
  check("Public sign-up disabled for invite-only use", auth.disable_signup === true)
  const { data, error } = await api.storage.getBucket("documents")
  check(
    "Private document bucket and upload limits",
    !error &&
      data.public === false &&
      Number(data.file_size_limit) === 3145728 &&
      data.allowed_mime_types?.length === 3 &&
      ["application/pdf", "image/jpeg", "image/png"].every((t) => data.allowed_mime_types.includes(t)),
  )
  const [state] = await query(`select
 (select count(*) from pg_tables where schemaname='public' and not rowsecurity and tablename <> '_prisma_migrations') as unprotected,
 (select count(*) from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='changes') as realtime,
 (select count(*) from pg_policies where schemaname='storage' and tablename='objects' and cmd in ('ALL','SELECT')) as storage_read_policies,
 (select count(*) from pg_policies where schemaname='public' and tablename='changes' and policyname='branch_signals') as signal_policies`)
  check("RLS enabled on public app tables", state.unprotected === "0")
  check(
    "Branch signals published and restricted",
    state.realtime === "1" && state.signal_policies === "1",
  )
  check("No direct Storage read policies requiring manual review", state.storage_read_policies === "0")
  for (const table of ["sales", "employees", "journal_entries", "attachments", "changes"]) {
    const result = await anon.from(table).select("*", { head: true, count: "exact" })
    check(
      "Anonymous read denied for " + table,
      [401, 403].includes(result.status) || (result.status === 200 && result.count === 0),
    )
  }
  if (failed.length) process.exitCode = 1
}
try {
  await inspect()
} catch {
  console.error("Could not finish hosted checks. Verify connectivity and configuration.")
  process.exitCode = 1
} finally {
  await globalThis.client?.$disconnect()
}
