import { useState } from "react"
import type { Context } from "./shared"
import { Button } from "./ui/button"
import { sumBy } from "../lib/reports"
import { inr } from "../lib/spec"
import { amount } from "../lib/finance"
export function Reconcile({ ctx }: { ctx: Context }) {
  const [account, select] = useState(""),
    [asOf, pick] = useState(ctx.day),
    [value, edit] = useState("")
  const funds = ctx.data.accounts.filter(
    (a) => ["Bank", "Cash", "UPI"].includes(a.kind) || ["Cash", "UPI", "Bank"].includes(a.name),
  )
  const selected = account || funds[0]?.id
  const lines = ctx.data.journal_lines.filter((r) => r.account === selected && r.day <= asOf)
  const total = sumBy(lines, "debit") - sumBy(lines, "credit")
  const difference = /^\d{1,11}(\.\d{1,2})?$/.test(value) ? amount(value) - total : null
  return (
    <section className="panel tools">
      <h2>Balance reconciliation</h2>
      <div className="actions mt-3">
        <select aria-label="Reconcile account" value={selected} onChange={(e) => select(e.target.value)}>
          {funds.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <input
          aria-label="Statement date"
          type="date"
          value={asOf}
          onChange={(e) => pick(e.target.value)}
        />
        <input
          aria-label="Statement balance"
          placeholder="Statement balance (₹)"
          type="number"
          min="0"
          step=".01"
          value={value}
          onChange={(e) => edit(e.target.value)}
        />
      </div>
      <p>
        Ledger balance <b>{inr(total)}</b>
        {difference !== null && (
          <>
            {" "}
            · Difference <b>{inr(difference)}</b>
          </>
        )}
      </p>
      {ctx.can("create") && (
        <Button
          variant="outline"
          onClick={() =>
            ctx.open("journal_entries", undefined, "create", "Record transfer or adjustment")
          }
        >
          Record transfer or adjustment
        </Button>
      )}
    </section>
  )
}
