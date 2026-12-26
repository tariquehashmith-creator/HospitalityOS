import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { POST } from "../app/api/auth/route"
import { identity } from "../lib/auth"

const env = vi.hoisted(() => ({
  client: {
    auth: {
      getUser: vi.fn(),
      verifyOtp: vi.fn(),
      signOut: vi.fn(),
      signInWithPassword: vi.fn(),
      updateUser: vi.fn(),
      resetPasswordForEmail: vi.fn(),
    },
  },
  set: vi.fn(),
  query: vi.fn(async () => [{ hits: "1" }]),
}))
vi.mock("next/headers", () => ({ cookies: async () => ({ getAll: () => [], set: env.set }) }))
vi.mock("../lib/database", () => ({ local: false, demoUser: "", query: env.query }))
vi.mock("@supabase/ssr", () => ({
  createServerClient: (
    _url: string,
    _key: string,
    config: { cookies: { setAll: (a: unknown[]) => void } },
  ) => {
    config.cookies.setAll([{ name: "session", value: "test-only", options: {} }])
    return env.client
  },
}))
const app = "https://hotel.example"
const auth = env.client.auth
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", app)
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://test.example")
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "example-public-key")
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})
function submit(action: string, extra: Record<string, string> = {}) {
  const form = new FormData()
  for (const [key, value] of Object.entries({ action, ...extra })) form.set(key, value)
  return POST(new Request(app + "/api/auth", { method: "POST", headers: { origin: app }, body: form }))
}
it("handles login failures and clears the session on logout", async () => {
  auth.signInWithPassword
    .mockResolvedValueOnce({ error: { message: "internal error" } })
    .mockResolvedValueOnce({ error: null })
  const params = { email: "owner@example.com", password: "example login" }
  const failed = await submit("login", params)
  expect(failed.status).toBe(401)
  expect(await failed.text()).not.toContain("internal error")
  const ok = await submit("login", params)
  expect(ok.status).toBe(200)
  expect(ok.headers.get("cache-control")).toContain("no-store")
  expect(env.set).toHaveBeenCalledWith(
    "session",
    "test-only",
    expect.objectContaining({ httpOnly: true, secure: true, sameSite: "lax" }),
  )
  auth.getUser.mockResolvedValueOnce({ data: { user: { id: "test" } } })
  auth.signOut.mockResolvedValue({ error: null })
  expect((await submit("logout")).status).toBe(200)
  expect(auth.signOut).toHaveBeenCalled()
})
it("requires a valid current session for a protected request", async () => {
  auth.getUser.mockResolvedValueOnce({ data: { user: null } })
  await expect(identity(new Request(app + "/api/work"))).rejects.toMatchObject({ status: 401 })
})
it("verifies invitation and recovery tokens and validates password changes", async () => {
  for (const action of ["invite", "recovery"]) {
    auth.verifyOtp.mockResolvedValueOnce({ error: {} }).mockResolvedValueOnce({ error: null })
    const token = "test-token-value"
    expect((await submit(action, { token })).status).toBe(400)
    expect((await submit(action, { token })).status).toBe(200)
    expect(auth.verifyOtp).toHaveBeenLastCalledWith({ type: action, token_hash: token })
  }
  expect((await submit("reset", { password: "short" })).status).toBe(400)
  expect(auth.updateUser).not.toHaveBeenCalled()
  auth.updateUser.mockResolvedValue({ error: null })
  expect((await submit("reset", { password: "test-password" })).status).toBe(200)
  expect(auth.updateUser).toHaveBeenCalledOnce()
})
it("uses the configured redirect and a generic password recovery response", async () => {
  const email = "staff@example.com"
  auth.resetPasswordForEmail.mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: {} })
  const sent = await submit("forgot", { email }),
    unknown = await submit("forgot", { email })
  expect(await sent.json()).toEqual(await unknown.json())
  expect(auth.resetPasswordForEmail).toHaveBeenCalledWith(email, { redirectTo: app })
})
it("uses the exact protected preview domain for writes and redirects", async () => {
  vi.stubEnv("VERCEL_ENV", "preview")
  vi.stubEnv("VERCEL_URL", "hospitality-os-test.vercel.app")
  const preview = "https://hospitality-os-test.vercel.app"
  const email = "staff@example.com"
  const request = (origin: string) => {
    const body = new URLSearchParams({ action: "forgot", email })
    return POST(new Request(preview + "/api/auth", { method: "POST", headers: { origin }, body }))
  }
  expect((await request(app)).status).toBe(403)
  expect((await request(preview + ".example.com")).status).toBe(403)
  expect(env.query).not.toHaveBeenCalled()
  expect((await request(preview)).status).toBe(200)
  expect(auth.resetPasswordForEmail).toHaveBeenCalledWith(email, { redirectTo: preview })
  vi.stubEnv("VERCEL_URL", undefined)
  expect((await request(app)).status).toBe(503)
})
