import { createServer } from "node:http"
import { channel } from "node:diagnostics_channel"
import next from "next"
import { Server } from "socket.io"

const dev = process.argv.includes("--dev")
const sample = process.argv.includes("--test-server")
const hostname = sample ? "127.0.0.1" : "localhost"
const port = sample ? 3210 : Number(process.env.PORT || 3001)
const app = next({ dev, hostname, port, ...(sample ? { webpack: true } : {}) })
await app.prepare()
const handle = app.getRequestHandler()
const http = createServer((req, res) => handle(req, res))
const origin = process.env.NEXT_PUBLIC_APP_URL || `http://${hostname}:${port}`
const io = new Server(http, {
  serveClient: false,
  transports: ["websocket"],
  destroyUpgrade: false,
  maxHttpBufferSize: 4096,
  allowRequest(req, done) {
    done(null, req.headers.origin === origin)
  },
})

// Only a verified API request can issue a single-use room grant. The socket
// never accepts client-supplied branch IDs, access tokens or change events.
const tickets = new Map()
const room = (branch) => "branch:" + branch
const personal = (user) => "user:" + user
channel("hospitality.live.grant").subscribe(({ ticket, user, branch, revision }) => {
  tickets.set(ticket, { user, branch, revision, expires: Date.now() + 30000 })
})
setInterval(() => {
  for (const [ticket, grant] of tickets) if (grant.expires <= Date.now()) tickets.delete(ticket)
}, 30000).unref()
io.use((socket, next) => {
  const ticket = socket.handshake.auth?.ticket
  const grant = tickets.get(ticket)
  tickets.delete(ticket)
  if (!grant || grant.expires <= Date.now()) return next(new Error("Sign in again"))
  socket.data = grant
  next()
})
io.on("connection", (socket) => {
  const { user, branch, revision } = socket.data
  socket.join([room(branch), personal(user)])
  socket.emit("ready", revision)
  // Periodically renew authorization, even on a long-lived connection.
  const expiry = setTimeout(() => socket.disconnect(true), 10 * 60 * 1000)
  socket.once("disconnect", () => clearTimeout(expiry))
})
channel("hospitality.live.commit").subscribe(({ branch, user, revoke }) => {
  const rooms = []
  if (branch) rooms.push(room(branch))
  if (user) rooms.push(personal(user))
  if (rooms.length) io.to(rooms).emit("changed")
  if (revoke && user) {
    for (const [ticket, grant] of tickets)
      if (grant.user === user && (!branch || grant.branch === branch)) tickets.delete(ticket)
    for (const socket of io.of("/").sockets.values()) {
      if (socket.data.user === user && (!branch || socket.data.branch === branch))
        socket.disconnect(true)
    }
  }
})
http.listen(port, hostname, () =>
  console.log(`HospitalityOS with Socket.IO on http://${hostname}:${port}`),
)
