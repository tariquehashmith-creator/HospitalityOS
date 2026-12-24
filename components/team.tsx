import { useState } from "react"
import { toast } from "sonner"
import { format, eachDayOfInterval, parseISO, endOfMonth } from "date-fns"
import { type Context, request } from "./shared"
import { enums } from "../lib/spec"
import { iso, showDate } from "../lib/reports"
import { Button } from "./ui/button"
export function Team({ ctx, payroll }: { ctx: Context; payroll: boolean }) {
  const { day, data, branch, can, refresh, open } = ctx
  const [date, pick] = useState(payroll ? day.slice(0, 7) : day)
  const [status, choose] = useState("Present"),
    [busy, wait] = useState(false),
    [expanded, expand] = useState(false)
  const period = (date || day).slice(0, 7) + "-01"
  const staff = data.employees.filter((e) => e.status === "Active")
  const records = payroll ? data.payroll : data.attendance
  const missing = staff.filter(
    (e) => !records.some((r) => r.employee === e.id && (payroll ? r.period === period : r.day === date)),
  )
  const start = parseISO(period)
  const days = eachDayOfInterval({ start, end: endOfMonth(start) })
  async function submit() {
    if (
      !confirm(
        (payroll ? "Generate pending payroll" : "Record " + status) +
          " for " +
          missing.length +
          " employees on " +
          (payroll ? date : showDate(date)) +
          "?",
      )
    )
      return
    wait(true)
    try {
      const result = await request("work", {
        branch,
        request: crypto.randomUUID(),
        action: "batch",
        table: payroll ? "payroll" : "attendance",
        values: { date, status },
      })
      toast.success(result.count + " records created")
      refresh()
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      wait(false)
    }
  }
  return (
    <section className="panel tools">
      <div className="actions">
        <input
          aria-label="Team period"
          type={payroll ? "month" : "date"}
          value={date}
          onChange={(e) => pick(e.target.value)}
        />
        {!payroll && can("create") && (
          <select aria-label="Attendance status" value={status} onChange={(e) => choose(e.target.value)}>
            {enums["attendance.status"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        )}
        {can("create") && (
          <Button variant="outline" onClick={submit} disabled={!date || !missing.length || busy}>
            {payroll ? "Generate payroll" : "Mark attendance"} ({missing.length})
          </Button>
        )}
        {!payroll && (
          <Button variant="outline" onClick={() => expand(!expanded)}>
            {expanded ? "Hide calendar" : "Monthly calendar"}
          </Button>
        )}
      </div>
      <small>
        Existing records are skipped. {payroll ? "Review individual adjustments before approval." : ""}
      </small>
      {expanded && (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Employee</th>
                {days.map((d) => (
                  <th key={iso(d)}>{format(d, "dd EEE")}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {staff.map((e) => (
                <tr key={e.id}>
                  <td>{e.name}</td>
                  {days.map((d) => {
                    const r = records.find((a) => a.employee === e.id && a.day === iso(d))
                    return (
                      <td key={iso(d)}>
                        {r ? (
                          <button data-status={r.status} onClick={() => open("attendance", r)}>
                            {r.status}
                          </button>
                        ) : (
                          "—"
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
