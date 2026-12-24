import { cpSync, mkdirSync, mkdtempSync } from "node:fs"
import { join, resolve } from "node:path"
import { spawn } from "node:child_process"

// Never point browser writes at the developer's Supabase project.
const base = resolve(".next")
mkdirSync(base, { recursive: true })
const folder = mkdtempSync(join(base, "hos-test-"))
for (const file of [
  "server.mjs",
  "app",
  "components",
  "lib",
  "public",
  "prisma",
  "generated",
  "package.json",
  "tsconfig.json",
  "postcss.config.mjs",
  "next.config.ts",
]) {
  cpSync(resolve(file), join(folder, file), { recursive: true })
}
const env = { ...process.env }
for (const key of Object.keys(env)) {
  if (
    /^(?:DATABASE_URL|DIRECT_URL|NEXT_PUBLIC_APP_URL|NEXT_PUBLIC_SUPABASE_.*|SUPABASE_.*|CRON_SECRET|VERCEL.*)$/i.test(
      key,
    )
  )
    delete env[key]
}
const server = spawn(process.execPath, [join(folder, "server.mjs"), "--dev", "--test-server"], {
  cwd: folder,
  env,
  windowsHide: true,
  stdio: "inherit",
})
server.on("exit", (code) => {
  process.exitCode = code ?? 1
})
for (const signal of ["SIGTERM", "SIGINT"]) process.once(signal, () => server.kill(signal))
