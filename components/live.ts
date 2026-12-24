import { io } from "socket.io-client"
import { createClient } from "@supabase/supabase-js"
import { request } from "./shared"

type Options = {
  branch: string
  token?: string
  sockets?: boolean
  changed: () => void
  status: (connected: boolean) => void
  revision: () => string
}

export function subscribeWorkspace({ branch, token, sockets, changed, status, revision }: Options) {
  let closed = false
  let retry: ReturnType<typeof setTimeout>
  let connectedBefore = false
  const socket = sockets
    ? io({
        autoConnect: false,
        forceNew: true,
        transports: ["websocket"],
        auth: (callback) => {
          request("live", { branch })
            .then(({ ticket }) => {
              if (!closed) callback({ ticket })
            })
            .catch((error) => {
              if (closed) return
              if (error.status === 401 || error.status === 403) changed()
              callback({})
            })
        },
      })
    : undefined
  const reconnect = () => {
    if (closed) return
    status(false)
    clearTimeout(retry)
    retry = setTimeout(() => {
      if (!closed && !socket?.connected) socket?.connect()
    }, 4000)
  }
  socket?.on("ready", (latest: string) => {
    if (closed) return
    status(true)
    if (connectedBefore || latest !== revision()) changed()
    connectedBefore = true
  })
  socket?.on("changed", changed)
  socket?.on("disconnect", (reason) => {
    if (closed) return
    status(false)
    if (reason === "io server disconnect") {
      changed()
      reconnect()
    }
  })
  socket?.on("connect_error", () => {
    if (!socket?.active) reconnect()
  })
  socket?.connect()

  // Supabase also covers writes committed in other server processes.
  const supabase = token
    ? createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        { auth: { persistSession: false, autoRefreshToken: false } },
      )
    : undefined
  let subscribed = false
  if (supabase && token) {
    const client = supabase
    void client.realtime
      .setAuth(token)
      .then(() => {
        if (closed) return
        client
          .channel("updates-" + branch)
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "changes", filter: "branch_id=eq." + branch },
            changed,
          )
          .subscribe((state) => {
            if (closed) return
            if (!sockets) status(state === "SUBSCRIBED")
            if (state === "SUBSCRIBED") {
              if (subscribed || !socket?.connected) changed()
              subscribed = true
            }
          })
      })
      .catch(() => {
        if (!closed && !sockets) status(false)
      })
  }
  return () => {
    closed = true
    clearTimeout(retry)
    socket?.removeAllListeners()
    socket?.disconnect()
    if (supabase) void supabase.removeAllChannels()
  }
}
