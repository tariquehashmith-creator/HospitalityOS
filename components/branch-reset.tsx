import { useEffect, useState } from "react"
import { ArchiveRestore, Archive } from "lucide-react"
import { toast } from "sonner"
import type { ResetPreview } from "../lib/reset"
import { request } from "./shared"
import { SidePanel } from "./side-panel"
import { Button } from "./ui/button"

type Props = {
  branch: string
  business: string
  name: string
  dark: boolean
  done: (id: string) => void
}

export function BranchReset(props: Props) {
  const [open, setOpen] = useState(false)
  return (
    <div className="mt-7 border-t border-[var(--border)] pt-5">
      <h2>Reset branch data</h2>
      <p className="mt-1 mb-4 max-w-xl text-sm">
        Start fresh in <strong>{props.name}</strong>. Review what will be archived before you confirm.
      </p>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <ArchiveRestore size={16} /> Review reset
      </Button>
      {open && <Review {...props} close={() => setOpen(false)} />}
    </div>
  )
}

function Review({ branch, business, name, dark, done, close }: Props & { close: () => void }) {
  const [preview, setPreview] = useState<ResetPreview>()
  const [text, setText] = useState("")
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  useEffect(() => {
    let active = true
    request("reset", { action: "preview", branch })
      .then((data) => {
        if (active) setPreview(data)
      })
      .catch((e) => {
        if (active) setError(e.message)
      })
    return () => {
      active = false
    }
  }, [branch])
  const ready = preview && checked && text === preview.confirmation && !busy && !error
  return (
    <SidePanel
      title="Reset branch data"
      subtitle={business}
      dark={dark}
      close={() => {
        if (!busy) close()
      }}
    >
      <form
        onSubmit={async (event) => {
          event.preventDefault()
          if (!ready) return
          setBusy(true)
          try {
            const result = await request("reset", {
              action: "reset",
              branch,
              revision: preview.revision,
              confirmation: text,
              acknowledged: checked,
            })
            toast.success("Branch reset. You can start entering real data.")
            done(result.branch)
          } catch (e) {
            setError((e as Error).message)
            setBusy(false)
          }
        }}
      >
        <div className="entryFields">
          {!preview && !error && <p role="status">Counting branch records…</p>}
          {preview && (
            <div className="grid gap-5 text-sm leading-relaxed">
              <div>
                <h2 className="mb-1">Start fresh in {name}</h2>
                <p>This affects everyone using this branch. Other branches stay unchanged.</p>
              </div>
              <div className="rounded-xl border border-[var(--border)] p-4">
                <strong className="mb-2 flex items-center gap-2">
                  <Archive size={16} /> Records to archive
                </strong>
                <dl className="grid gap-2">
                  {preview.totals.map(({ label, count }) => (
                    <div className="flex justify-between gap-3" key={label}>
                      <dt>{label}</dt>
                      <dd className="font-medium tabular-nums">{count.toLocaleString("en-IN")}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <p>
                Logins, team roles and business settings carry over. Accounts, departments and expense
                categories return to defaults. Balances and date locks clear. Old recurring expenses stop.
              </p>
              <p>
                Previous records and files stay in the database and storage. They disappear from the app.
                There is no in-app undo.
              </p>
              <label className="flex items-start gap-3">
                <input
                  className="resetCheck"
                  type="checkbox"
                  checked={checked}
                  disabled={busy}
                  onChange={(e) => setChecked(e.target.checked)}
                />
                I understand that everyone in this branch will start with an empty workspace.
              </label>
              <label>
                Type <strong className="select-all">{preview.confirmation}</strong> to confirm
                <input
                  value={text}
                  autoComplete="off"
                  spellCheck={false}
                  disabled={busy}
                  onChange={(e) => setText(e.target.value)}
                />
              </label>
            </div>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
        <div className="panelButtons">
          <Button type="button" variant="outline" disabled={busy} onClick={close}>
            Cancel
          </Button>
          <Button type="submit" variant="ghost" className="resetConfirm" disabled={!ready}>
            {busy ? "Resetting…" : "Reset branch"}
          </Button>
        </div>
      </form>
    </SidePanel>
  )
}
