import { expect, it } from "vitest"
import { origin } from "../lib/auth"
import { GET as cron } from "../app/api/cron/route"
import { readable } from "../lib/spec"
it("rejects missing or cross-origin writes", () => {
  expect(() =>
    origin(
      new Request("http://localhost/api/work", {
        method: "POST",
        headers: { origin: "https://wrong.example" },
      }),
    ),
  ).toThrow("Invalid origin")
})
it("denies cron calls without bearer authorization", async () => {
  expect((await cron(new Request("http://localhost/api/cron"))).status).toBe(401)
})
it("keeps private employee and financial data out of operational roles", () => {
  for (const t of [
    "employees",
    "employee_documents",
    "payroll",
    "salary_advances",
    "journal_lines",
    "accounts",
  ])
    expect(readable(t, ["view", "hotel", "restaurant"])).toBe(false)
  expect(readable("employees", ["view", "private"])).toBe(true)
})
