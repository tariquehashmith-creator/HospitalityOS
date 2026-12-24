import { z } from "zod"
import "dotenv/config"
const config = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url({ protocol: /^https$/ }),
  NEXT_PUBLIC_APP_URL: z
    .url()
    .refine((value) => new URL(value).origin === value, "Use origin without trailing slash"),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
  SUPABASE_SECRET_KEY: z.string().min(20),
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//),
  DIRECT_URL: z.string().regex(/^postgres(ql)?:\/\//),
  CRON_SECRET: z.string().min(16),
})
const result = config.safeParse(process.env)
if (!result.success) {
  console.error(
    "Missing or invalid settings",
    result.error.issues.map((issue) => issue.path.join(".")),
  )
  process.exitCode = 1
} else if (
  result.data.DIRECT_URL === result.data.DATABASE_URL ||
  result.data.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY === result.data.SUPABASE_SECRET_KEY
) {
  console.error("Use distinct database connections and separate public and secret keys.")
  process.exitCode = 1
} else console.log("Environment values passed format checks.")
