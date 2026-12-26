import { cookies } from "next/headers"
import { createServerClient } from "@supabase/ssr"
import { createClient } from "@supabase/supabase-js"
import { z } from "zod"
import { Problem, ensure } from "./store"
import { query, demoUser, local } from "./database"
import { createHash } from "node:crypto"
export function appOrigin() {
  if (process.env.VERCEL_ENV === "preview") {
    const host = process.env.VERCEL_URL
    ensure(host, "Missing preview domain", 503)
    return "https://" + host
  }
  return process.env.NEXT_PUBLIC_APP_URL
}
export function origin(req: Request) {
  const url = new URL(req.url)
  if (local)
    ensure(
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
        /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.get("host") || ""),
      "Local access only",
      403,
    )
  if (req.method === "POST")
    ensure(
      req.headers.get("origin") ===
        (local ? url.protocol + "//" + req.headers.get("host") : appOrigin()),
      "Invalid origin",
      403,
    )
}
function config() {
  return z
    .object({
      NEXT_PUBLIC_APP_URL: z.url(),
      NEXT_PUBLIC_SUPABASE_URL: z.url(),
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(10),
    })
    .parse({
      NEXT_PUBLIC_APP_URL: appOrigin(),
      NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    })
}
export function admin() {
  ensure(process.env.SUPABASE_SECRET_KEY, "Supabase administrator key required", 503)
  return createClient(config().NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
export async function supabase() {
  const env = config()
  const jar = await cookies()
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(items) {
        for (const { name, value, options } of items)
          jar.set(name, value, {
            ...options,
            httpOnly: true,
            sameSite: "lax",
            secure: env.NEXT_PUBLIC_APP_URL.startsWith("https:"),
          })
      },
    },
  })
}
export async function rate(key: string, limit = 120) {
  if (local) return
  const [row] = await query(
    `insert into rate_limits values($1,1,now()+interval '1 minute') on conflict(key) do update set hits=case when rate_limits.expires<=now() then 1 else rate_limits.hits+1 end, expires=case when rate_limits.expires<=now() then now()+interval '1 minute' else rate_limits.expires end returning hits`,
    [createHash("sha256").update(key).digest("hex")],
  )
  ensure(Number(row.hits) <= limit, "Too many requests. Try again in a minute.", 429)
}
export async function identity(req: Request) {
  origin(req)
  if (local) return demoUser
  const {
    data: { user },
  } = await (await supabase()).auth.getUser()
  ensure(user, "Sign in to continue", 401)
  await rate(user.id)
  return user.id
}
export const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } })
export function failure(e: unknown) {
  if (e instanceof Problem) return json({ message: e.message }, e.status)
  if (e instanceof z.ZodError) return json({ message: "Check the required fields and formats." }, 400)
  if (e instanceof Error && /unique constraint|duplicate key|23505/i.test(e.message))
    return json({ message: "This record already exists." }, 409)
  console.error("Operation failed", e instanceof Error ? e.name : "Unknown")
  return json({ message: "Could not complete the request. Check data and server configuration." }, 500)
}
