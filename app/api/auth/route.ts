import { notifyChange } from "../../../lib/live"
import { z } from "zod"
import { supabase, origin, failure, json, rate } from "../../../lib/auth"
import { ensure } from "../../../lib/store"
import { local } from "../../../lib/database"
export async function POST(req: Request) {
  try {
    origin(req)
    ensure(!local, "Sign-in is unavailable in the local sample.")
    await rate(req.headers.get("x-vercel-forwarded-for") || req.headers.get("x-real-ip") || "auth", 12)
    const { auth } = await supabase()
    const f = Object.fromEntries(await req.formData())
    const action = z.enum(["login", "forgot", "reset", "logout", "invite", "recovery"]).parse(f.action)
    if (action === "logout") {
      const {
        data: { user },
      } = await auth.getUser()
      ensure(!(await auth.signOut()).error, "Unable to sign out")
      if (user) notifyChange(undefined, user.id, true)
      return json({})
    }
    if (action === "invite" || action === "recovery") {
      ensure(
        !(await auth.verifyOtp({ type: action, token_hash: z.string().min(12).parse(f.token) })).error,
        "Link invalid or expired",
      )
      return json({})
    }
    if (action === "reset") {
      const password = z.string().min(10).max(128).parse(f.password)
      ensure(!(await auth.updateUser({ password })).error, "Password update failed. Sign in again.")
      return json({})
    }
    const email = z.email().parse(f.email)
    if (action === "forgot") {
      await auth.resetPasswordForEmail(email, { redirectTo: process.env.NEXT_PUBLIC_APP_URL })
      return json({ message: "If registered, check your inbox for a recovery link." })
    }
    ensure(
      !(await auth.signInWithPassword({ email, password: z.string().min(1).max(128).parse(f.password) }))
        .error,
      "Invalid email or password",
      401,
    )
    return json({})
  } catch (e) {
    return failure(e)
  }
}
