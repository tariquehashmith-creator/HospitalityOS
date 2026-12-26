"use client"
import { useCallback, useEffect, useRef, useState } from "react"
import { subscribeWorkspace } from "./live"
import { BranchReset } from "./branch-reset"
import { SidePanel } from "./side-panel"
import { Toaster, toast } from "sonner"
import {
  LayoutDashboard,
  Utensils,
  BedDouble,
  ReceiptText,
  Users,
  Package,
  Wallet,
  ChartNoAxesColumn,
  Settings,
  PanelLeft,
  Search,
  Bell,
  Sun,
  Moon,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  Plus,
  CalendarDays,
  Building2,
  Hotel,
  LogOut,
  Menu,
  ArrowRight,
} from "lucide-react"
import { navigation, label, today, type Data } from "../lib/spec"
import { range } from "../lib/reports"
import type { Row } from "../lib/store"
import { Dashboard } from "./dashboard"
import { Records } from "./records"
import { Editor, Detail } from "./form"
import { request, titleFor, type Context, type Dialog, type Open } from "./shared"
import { Button } from "./ui/button"

function viewFor(page: string) {
  const special: Row = {
    "Pending approvals": "Approvals",
    "Activity Logs": "Logs",
    "Sales History": "Sales",
    "All Expenses": "Bills",
    "Salary Payments": "Salaries",
    "Sales Reports": "Restaurant",
    "Room Reports": "RoomReports",
    "Customer Outstanding": "Outstanding",
    "Vendor Outstanding": "Outstanding",
    "Expense Reports": "Expenses",
    "Employee Reports": "Employees",
    "Payroll Reports": "Employees",
    "Inventory Reports": "Inventory",
    "Financial Reports": "Finance",
  }
  return special[page] || navigation.find((g) => Object.hasOwn(g.pages, page))?.name || "Dashboard"
}
function usePopup(
  dialog?: Dialog,
  branch?: string,
  stamp?: string,
): { data?: Data; loading?: boolean; error?: string } {
  const [result, update] = useState<{ key: string; data?: Data; error?: string; dialog?: Dialog }>()
  const action = dialog?.action
  const id = dialog?.row?.id
  const view =
    action === "search"
      ? "Search"
      : action === "detail" && id
        ? "Detail"
        : action === "create" || action === "edit" || action === "pay"
          ? "Forms"
          : ""
  const path =
    branch && view
      ? "work?" +
        new URLSearchParams({
          branch,
          view,
          ...(view === "Detail"
            ? { table: dialog!.table, id: id! }
            : view === "Forms"
              ? { table: action === "pay" ? "payment" : dialog!.table }
              : {}),
        })
      : ""
  const key = path + stamp
  useEffect(() => {
    if (!path) return
    let cancelled = false
    const timer = setTimeout(() => {
      request(path)
        .then(({ data }) => {
          if (!cancelled) update({ key, data, dialog })
        })
        .catch((e) => {
          if (cancelled) return
          if (e.status === 401 || e.status === 403) location.replace("/")
          else
            update((old) =>
              old?.dialog === dialog && old?.data && view === "Forms"
                ? old
                : { key, error: e.message, dialog },
            )
        })
    }, 0)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [path, key, dialog, view])
  if (!path) return {}
  if (result?.dialog !== dialog || !result || (result.key !== key && !result.data))
    return { loading: true }
  return result
}
type State = {
  stamp: string
  available: string[]
  version: string
  time: number
  key: string
  count?: number
  page?: number
  data: Data
  branch: string
  branches: Row[]
  local: boolean
  sockets?: boolean
  token?: string
}
const icons = [Utensils, BedDouble, ReceiptText, Users, Package, Wallet, ChartNoAxesColumn, Settings]
const quick: Row = {
  "Add Sale": "sales",
  "Add Expense": "expenses",
  "Add Employee": "employees",
  "New reservation": "reservations",
  "Mark attendance": "attendance",
  "New purchase": "purchases",
  "Journal entry": "journal_entries",
}
function Brand() {
  return (
    <div className="brand row">
      <span className="logo">
        <Hotel size={20} />
      </span>
      <span>
        Hospitality<span>OS</span>
      </span>
    </div>
  )
}
function Auth({ initial, onBack }: { initial: string; onBack?: () => void }) {
  const [mode, set] = useState(initial),
    [busy, wait] = useState(false)
  const reset = ["reset", "invite", "recovery"].includes(mode)
  return (
    <section className="auth">
      <form
        className="panel"
        onSubmit={async (e) => {
          e.preventDefault()
          wait(true)
          try {
            const body = new FormData(e.currentTarget)
            if (reset && mode !== "reset") {
              const params = new URLSearchParams(location.search)
              const token = params.get("token_hash")
              if (!token) throw Error("Missing confirmation token")
              const f = new FormData()
              f.set("token", token)
              f.set("action", mode)
              await request("auth", f)
              history.replaceState({}, "", "/")
              set("reset")
            }
            body.set("action", reset ? "reset" : mode)
            const result = await request("auth", body)
            if (result.message) {
              toast.success(result.message)
              set("login")
            } else location.replace("/")
          } catch (e) {
            toast.error((e as Error).message)
          } finally {
            wait(false)
          }
        }}
      >
        <Brand />
        <h1>{reset ? "Set password" : mode === "login" ? "Sign in" : "Recover password"}</h1>
        {!reset && (
          <label>
            Email
            <input type="email" name="email" autoComplete="email" required />
          </label>
        )}
        {mode !== "forgot" && (
          <label>
            {reset ? "New password" : "Password"}
            <input
              type="password"
              name="password"
              autoComplete={reset ? "new-password" : "current-password"}
              minLength={reset ? 10 : 1}
              required
            />
          </label>
        )}
        <Button disabled={busy} className="w-full">
          {busy
            ? "Please wait…"
            : reset
              ? "Save password"
              : mode === "login"
                ? "Sign in"
                : "Send recovery link"}
          <ArrowRight size={15} />
        </Button>
        <button
          type="button"
          className="link"
          onClick={() => (onBack ? onBack() : set(mode === "login" ? "forgot" : "login"))}
        >
          {mode === "login" ? "Forgot password?" : "Back"}
        </button>
      </form>
    </section>
  )
}
function Shell() {
  const [state, set] = useState<State>(),
    [auth, login] = useState(""),
    [error, fail] = useState("")
  const [page, navigate] = useState("Dashboard"),
    [group, expand] = useState(""),
    [small, collapse] = useState(false),
    [mobile, drawer] = useState(false)
  const [dialog, show] = useState<Dialog>(),
    [search, query] = useState(""),
    [dark, theme] = useState(false),
    [online, network] = useState(true)
  const [filter, choose] = useState("Today"),
    [from, start] = useState(""),
    [to, end] = useState("")
  const serial = useRef(0)
  const cache = useRef(new Map<string, State>())
  const active = useRef({ branch: "", key: "view=Dashboard" })
  const pending = useRef(false)
  const dirty = useRef(false)
  const lastRead = useRef(0)
  const revision = useRef("")
  const [liveBranch, connected] = useState("")
  const [busy, loading] = useState(false)
  const load = useCallback(
    async (branch = "", key = "view=Dashboard", mode: "navigate" | "check" | "save" = "navigate") => {
      if (branch !== active.current.branch || mode === "save") cache.current.clear()
      active.current = { branch, key }
      const id = ++serial.current
      const cached = cache.current.get(key)
      const revalidate = dirty.current
      dirty.current = false
      if (cached && !revalidate && mode === "navigate" && Date.now() - cached.time < 30000) {
        pending.current = false
        set(cached)
        loading(false)
        return
      }
      pending.current = true
      if (mode === "navigate") loading(true)
      try {
        const params = new URLSearchParams(key)
        if (branch) params.set("branch", branch)
        if (cached) params.set("version", cached.version)
        const result = await request("work?" + params)
        if (serial.current !== id) return
        const data: State = { ...(result.unchanged ? cached : {}), ...result, key, time: Date.now() }
        active.current.branch = data.branch || ""
        revision.current = data.branches.find((b) => b.id === data.branch)?.revision || ""
        const previous = cache.current.values().next().value
        if (previous && (previous.stamp !== data.stamp || previous.branch !== data.branch)) {
          cache.current.clear()
          const rights = (entry: State) => entry.branches.find((row) => row.id === entry.branch)?.rights
          if (rights(previous) !== rights(data)) {
            show(undefined)
            if (data.branch) {
              location.replace("/")
              return
            }
          }
        }
        if (data.branch) {
          cache.current.set(key, data)
          if (cache.current.size > 6) cache.current.delete(cache.current.keys().next().value!)
        }
        lastRead.current = Date.now()
        set(data)
        fail("")
        if (mode !== "check") login("")
      } catch (e) {
        if (id !== serial.current) return
        cache.current.clear()
        if ((e as { status: number }).status === 401) {
          set(undefined)
          show(undefined)
          login("login")
        } else if ((e as { status: number }).status === 403 && branch) {
          location.replace("/")
        } else if (mode === "check") {
          lastRead.current = 0
          dirty.current = true
        } else fail((e as Error).message)
      } finally {
        if (id === serial.current) {
          pending.current = false
          loading(false)
        }
      }
    },
    [],
  )
  useEffect(() => {
    const timer = setTimeout(() => {
      if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
        void navigator.serviceWorker
          .register("/sw.js")
          .catch(() => toast.error("Installation unavailable"))
      theme(localStorage.getItem("theme") === "dark")
      network(navigator.onLine)
      const mode = new URLSearchParams(location.search).get("type") || ""
      if (["invite", "recovery"].includes(mode)) login(mode)
      else void load()
    }, 0)
    const sync = () => network(navigator.onLine)
    const shortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        show({ table: "search", action: "search", title: "Search" })
      }
      if (e.key === "Escape") {
        show(undefined)
        drawer(false)
      }
    }
    window.addEventListener("keydown", shortcut)
    window.addEventListener("online", sync)
    window.addEventListener("offline", sync)
    return () => {
      clearTimeout(timer)
      window.removeEventListener("keydown", shortcut)
      window.removeEventListener("online", sync)
      window.removeEventListener("offline", sync)
    }
  }, [load])
  const selected = state?.branch,
    token = state?.token,
    sockets = state?.sockets
  useEffect(() => {
    if (!selected) return
    let timer: ReturnType<typeof setTimeout>
    let closed = false
    const refresh = () => {
      if (closed || selected !== active.current.branch || (!dirty.current && document.hidden)) return
      if (pending.current) {
        if (dirty.current) timer = setTimeout(refresh, 250)
        return
      }
      if (dirty.current || Date.now() - lastRead.current >= 30000)
        void load(selected, active.current.key, "check")
    }
    const changed = () => {
      if (closed || active.current.branch !== selected) return
      dirty.current = true
      for (const key of cache.current.keys()) if (key !== active.current.key) cache.current.delete(key)
      clearTimeout(timer)
      timer = setTimeout(refresh, 120)
    }
    const unsubscribe = subscribeWorkspace({
      branch: selected,
      token,
      sockets,
      changed,
      revision: () => revision.current,
      status: (ok) => connected(ok ? selected : ""),
    })
    const poll = setInterval(refresh, 60000)
    document.addEventListener("visibilitychange", refresh)
    window.addEventListener("online", changed)
    return () => {
      closed = true
      clearTimeout(timer)
      clearInterval(poll)
      document.removeEventListener("visibilitychange", refresh)
      window.removeEventListener("online", changed)
      unsubscribe()
    }
  }, [selected, token, sockets, load])
  const popup = usePopup(dialog, selected, state?.stamp)
  if (auth) return <Auth initial={auth} onBack={state ? () => login("") : undefined} />
  if (error)
    return (
      <div className="auth">
        <section className="panel">
          <Brand />
          <h2>Unable to load workspace</h2>
          <p>{error}</p>
          <Button onClick={() => location.reload()}>Retry</Button>
        </section>
      </div>
    )
  if (!state)
    return (
      <div className="loading">
        <Brand />
        <p>Loading your workspace…</p>
        <div />
        <div />
        <div />
      </div>
    )
  const { data = {}, branches, branch, local } = state
  const current = branches.find((r) => r.id === branch)
  const can = (p: string) => !!current?.rights.split(",").includes(p)
  const settings = data.business_settings?.[0]
  const day = today(settings?.timezone, settings?.closing)
  const dateFilter =
    page === "Dashboard" ||
    page.endsWith(" Reports") ||
    [
      "Booking Calendar",
      "Sales Overview",
      "Expense Overview",
      "Cashbook",
      "Transactions",
      "Stock Consumption",
      "Wastage",
      "Investments",
      "Withdrawals",
      "Activity Logs",
      "Profit and Loss",
    ].includes(page)
  const period = range(filter, day, from || day, to || day)
  const open: Open = (table, row, action = "detail", title) => {
    show({ table, row, action, title })
    drawer(false)
  }
  const ctx: Context = {
    day,
    data,
    branch,
    can,
    local,
    period,
    open,
    refresh: () => void load(branch, state.key, "save"),
    historyPage:
      state.count === undefined
        ? undefined
        : {
            total: state.count,
            page: state.page || 0,
            load: (index) =>
              void load(
                branch,
                "view=" + viewFor(page) + (index === undefined ? "&all=1" : "&page=" + index),
              ),
          },
  }
  const dialogCtx = popup.data ? { ...ctx, data: popup.data } : ctx
  const detailRow = dialog && popup.data?.[dialog.table]?.find((r) => r.id === dialog.row?.id)
  const done = (id?: string) => {
    show(undefined)
    if (id) {
      navigate("Dashboard")
      set(undefined)
    }
    void load(id || branch, id ? "view=Dashboard" : state.key, "save")
  }
  async function logout() {
    const body = new FormData()
    body.set("action", "logout")
    try {
      await request("auth", body)
      location.replace("/")
    } catch (e) {
      toast.error((e as Error).message)
    }
  }
  if (!current)
    return (
      <div className="auth">
        <section className="panel">
          <Brand />
          <h1>Set up your business</h1>
          <Editor ctx={ctx} dialog={{ table: "onboard", action: "create" }} done={done} />
          <button onClick={logout}>Sign out</button>
        </section>
      </div>
    )
  const visible = navigation
    .map(({ name, pages }, i) => ({
      name,
      Icon: icons[i],
      items: Object.keys(pages).filter((k) => {
        const table = pages[k]
        return (
          (table === "preferences" || state.available.includes(table)) &&
          (!quick[k] || can("create")) &&
          (name !== "Reports" || can("reports")) &&
          (name !== "Finance" || can("finance")) &&
          (table !== "business_settings" || can("settings")) &&
          (k !== "Room Management" || can("hotel"))
        )
      }),
    }))
    .filter((g) => g.items.length)
  const parent = visible.find((g) => g.items.includes(page))
  const table = navigation.find((g) => g.name === parent?.name)?.pages[page] || "expenses"
  const adds = Object.entries(quick).filter(([, t]) => state.available.includes(t) && can("create"))
  function go(p: string) {
    show(undefined)
    drawer(false)
    if (quick[p]) {
      open(quick[p], undefined, "create", p)
      return
    }
    navigate(p)
    void load(branch, "view=" + viewFor(p))
    expand(visible.find((g) => g.items.includes(p))?.name || "")
    window.scrollTo(0, 0)
  }
  function toggle() {
    theme(!dark)
    localStorage.setItem("theme", dark ? "light" : "dark")
  }
  const profile = (
    <>
      {can("settings") && (
        <Button
          variant="outline"
          onClick={() => open("new_business", undefined, "create", "New business")}
        >
          New business
        </Button>
      )}
      <Button variant="outline" onClick={() => open("profile", undefined, "create", "Edit profile")}>
        Edit profile
      </Button>
      <Button variant="outline" onClick={toggle}>
        {dark ? "Light" : "Dark"} mode
      </Button>
      {!local && (
        <>
          <Button
            variant="outline"
            onClick={() => {
              show(undefined)
              login("reset")
            }}
          >
            Change password
          </Button>
          <Button variant="outline" onClick={logout}>
            <LogOut size={15} />
            Sign out
          </Button>
        </>
      )}
    </>
  )
  const searchText = search.toLowerCase().trim()
  return (
    <div className={"shell " + (dark ? "dark " : "") + (small ? "mini " : "") + (mobile ? "draw " : "")}>
      {mobile && <button aria-label="Close sidebar" className="shade" onClick={() => drawer(false)} />}
      <aside>
        <Brand />
        <div className="branch row">
          <Building2 size={19} />
          <span>
            <b>{current.business}</b>
            <small>{current.branch}</small>
          </span>
          <ChevronsUpDown size={15} />
          <select aria-label="Switch branch" value={branch} onChange={(e) => done(e.target.value)}>
            {branches.map((r) => (
              <option key={r.id} value={r.id}>
                {r.business} · {r.branch}
              </option>
            ))}
          </select>
        </div>
        <nav>
          <small>Workspace</small>
          <button
            title="Dashboard"
            className={page === "Dashboard" ? "active" : ""}
            onClick={() => go("Dashboard")}
          >
            <LayoutDashboard />
            <span>Dashboard</span>
          </button>
          {visible.map(({ name, items, Icon }) => (
            <div key={name}>
              {name === "Administration" && <small>System</small>}
              <button
                title={name}
                className={parent?.name === name ? "active" : ""}
                onClick={() => {
                  collapse(false)
                  expand(group === name ? "" : name)
                }}
              >
                <Icon />
                <span>{name}</span>
                {group === name ? <ChevronDown /> : <ChevronRight />}
              </button>
              {group === name && (
                <div className="sub">
                  {items.map((p) => (
                    <button key={p} className={p === page ? "current" : ""} onClick={() => go(p)}>
                      {p}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>
        <button className="profile row" onClick={() => go("Application Settings")}>
          <i>
            {current.name
              .split(" ")
              .map((s) => s[0])
              .join("")
              .slice(0, 2)}
          </i>
          <span>
            <b>{current.name}</b>
            <small>{current.role}</small>
          </span>
          <ChevronsUpDown size={15} />
        </button>
      </aside>
      <main>
        <header className="between">
          <div className="row">
            <button
              aria-label="Collapse sidebar"
              className="desktop"
              onClick={() => {
                collapse(!small)
                expand("")
              }}
            >
              <PanelLeft size={18} />
            </button>
            <button aria-label="Menu" className="mobile" onClick={() => drawer(true)}>
              <Menu size={21} />
            </button>
            <div className="crumb row">
              <button onClick={() => go("Dashboard")}>{parent?.name || "Workspace"}</button>
              <ChevronRight size={14} />
              <b>{page}</b>
            </div>
          </div>
          <div className="row headtools">
            <button
              className="search row"
              aria-label="Search"
              onClick={() => {
                query("")
                open("search", undefined, "search", "Search")
              }}
            >
              <Search size={16} />
              <span>Search anything…</span>
              <kbd>Ctrl K</kbd>
            </button>
            <button onClick={toggle} aria-label="Switch theme">
              {dark ? <Sun /> : <Moon />}
            </button>
            <button aria-label="Notifications" className="bell" onClick={() => go("Notifications")}>
              <Bell />
              {!!data.notifications?.length && <em />}
            </button>
          </div>
        </header>
        <div className="content">
          {!online && <p role="alert">Offline. Reconnect to save changes.</p>}
          <div className="between pageTitle">
            <div>
              <h1>{page}</h1>
              <p>
                {page === "Dashboard"
                  ? "Here’s what’s happening at " + current.business + " today."
                  : current.business + "  /  " + current.branch}
              </p>
            </div>
            <div className="actions">
              {dateFilter && (
                <div className="date row">
                  <CalendarDays size={16} />
                  {filter}
                  <ChevronDown size={15} />
                  <select
                    aria-label="Date range"
                    value={filter}
                    onChange={(e) => choose(e.target.value)}
                  >
                    {[
                      "Today",
                      "Yesterday",
                      "Last 7 days",
                      "This week",
                      "Last week",
                      "This month",
                      "Last month",
                      "This year",
                      "Financial year",
                      "Custom",
                    ].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </div>
              )}
              {!!adds.length && (
                <Button onClick={() => open("quick", undefined, "quick", "Quick add")}>
                  <Plus size={17} />
                  Quick add
                </Button>
              )}
            </div>
          </div>
          {dateFilter && filter === "Custom" && (
            <div className="actions tools">
              <input
                type="date"
                aria-label="From"
                max={to || day}
                value={from || day}
                onChange={(e) => start(e.target.value)}
              />
              <input
                type="date"
                aria-label="To"
                min={from || day}
                value={to || day}
                onChange={(e) => end(e.target.value)}
              />
            </div>
          )}
          {state.key.split("&")[0] !== "view=" + viewFor(page) ? (
            <p role="status">Loading {page}…</p>
          ) : page === "Dashboard" ? (
            <Dashboard {...ctx} go={go} />
          ) : page === "Application Settings" ? (
            <section className="panel">
              <h2>{current.name}</h2>
              <p>
                {current.role} · {current.branch}
              </p>
              <div className="actions">{profile}</div>
              {["Owner", "Super Admin"].includes(current.role) && can("manage") && can("settings") && (
                <BranchReset
                  key={branch}
                  branch={branch}
                  business={current.business}
                  name={current.branch}
                  dark={dark}
                  done={done}
                />
              )}
            </section>
          ) : (
            <div aria-busy={busy} className={busy ? "pointer-events-none opacity-60" : ""}>
              <Records key={page + branch} ctx={ctx} page={page} table={table} />
            </div>
          )}
          <footer>
            <span className="syncStatus" data-live={online && liveBranch === branch}>
              {!online ? "Offline" : liveBranch === branch ? "Live updates" : "Checking for updates"}
            </span>
            {local && " · Local sample · Resets when the server restarts"} · INR · {settings.timezone}
          </footer>
        </div>
      </main>
      {dialog && (
        <SidePanel
          dark={dark}
          close={() => show(undefined)}
          subtitle={current.branch}
          title={
            dialog.title ||
            (dialog.action === "detail"
              ? detailRow?.name || dialog.row?.name || label(dialog.table)
              : label(dialog.action) + " " + titleFor(dialog.table))
          }
        >
          {dialog.action === "quick" ? (
            adds.map(([k]) => (
              <button
                key={k}
                className="queue between"
                onClick={() => open(quick[k], undefined, "create", k)}
              >
                {k}
                <ChevronRight size={15} />
              </button>
            ))
          ) : dialog.action === "search" ? (
            <>
              <input
                autoFocus
                placeholder="Search pages or records…"
                value={search}
                onChange={(e) => query(e.target.value)}
              />
              {["Dashboard", ...visible.flatMap((g) => g.items)]
                .filter((p) => p.toLowerCase().includes(searchText))
                .map((p) => (
                  <button key={p} className="queue between" onClick={() => go(p)}>
                    {p}
                    <ChevronRight size={15} />
                  </button>
                ))}
              {popup.error && <p role="alert">{popup.error}</p>}
              {searchText && popup.loading && <p role="status">Searching records…</p>}
              {searchText &&
                Object.entries(popup.data || ({} as Data))
                  .flatMap(([t, rs]) =>
                    rs
                      .filter((r) => r.id && r.name?.toLowerCase().includes(searchText))
                      .map((r) => (
                        <button key={t + r.id} className="queue between" onClick={() => open(t, r)}>
                          {r.name}
                          <small>{label(t)}</small>
                        </button>
                      )),
                  )
                  .slice(0, 30)}
            </>
          ) : popup.error ? (
            <p role="alert">{popup.error}</p>
          ) : popup.loading ? (
            <p role="status">Loading…</p>
          ) : dialog.action === "detail" && dialog.row ? (
            detailRow ? (
              <Detail ctx={dialogCtx} t={dialog.table} r={{ ...dialog.row, ...detailRow }} />
            ) : (
              <p>Record unavailable</p>
            )
          ) : (
            <Editor
              key={dialog.table + dialog.action}
              ctx={dialogCtx}
              dialog={dialog}
              done={done}
              cancel={() => show(undefined)}
            />
          )}
        </SidePanel>
      )}
    </div>
  )
}
export default function Workspace() {
  return (
    <>
      <Toaster richColors />
      <Shell />
    </>
  )
}
