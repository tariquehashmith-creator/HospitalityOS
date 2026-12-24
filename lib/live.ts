import { channel } from "node:diagnostics_channel"
import { randomUUID } from "node:crypto"
import { ensure } from "./store"
const grants = channel("hospitality.live.grant")
const commits = channel("hospitality.live.commit")
export const socketEnabled = () => grants.hasSubscribers
export function grantSocket(user: string, branch: string, revision: string) {
  ensure(socketEnabled(), "Live server unavailable", 503)
  const ticket = randomUUID()
  grants.publish({ ticket, user, branch, revision })
  return ticket
}
// Dispatch only after the database transaction has successfully committed.
export function notifyChange(branch?: string, user?: string, revoke = false) {
  commits.publish({ branch, user, revoke })
}
