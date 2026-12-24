# Application architecture

The App Router renders a public shell. Protected data loads only through authenticated route handlers. components/workspace.tsx handles the current branch, navigation and dialogs. lib/spec.ts defines shared field metadata and navigation. Forms use React Hook Form and server-side Zod validation. lib/reports.ts computes reports from authorized records and journal lines. SVG charts convert values for rendering after monetary calculations.

## Server boundaries

- /api/auth handles login, logout, invitation confirmation and recovery with Supabase SSR cookies.
- /api/work resolves the active membership and returns allowed resources. Writes use lib/mutate.ts and a scoped transaction. lib/finance.ts posts balanced debit and credit entries. Sales, room charges, payroll and stock use the same ledger.
- /api/document validates a private attachment and obtains short-lived download links. /api/export checks export permission and renders submitted display values with React PDF or ExcelJS. Exported display values are user-controlled. Reconcile financial records against the database.
- /api/cron processes scheduled expenses from verified branch settings. Realtime sends branch change timestamps, followed by an authorized refetch. The service worker has no response cache.

## Live workspace

The Node.js entry point server.mjs attaches Socket.IO to the same HTTP server as Next.js. The /api/live endpoint verifies the current user and active branch before issuing a 30-second single-use grant over a private response. Each socket joins one branch and the signed-in user's personal room. The server renews authorization by disconnecting after ten minutes. The client requests a new grant when reconnecting.

Request handlers publish notifications through Node's diagnostics channel after successful transactions. This process-local connection is used for work actions, scheduled expenses, documents, membership changes and logout. Events carry no financial or personnel records. The browser coalesces invalidations, refreshes the active view through the normal permission-checked API, and updates open panels. Reconnects recheck the active revision. Supabase branch signals remain available for delivery between processes and a periodic check recovers missed events. Direct SQL writers must update the appropriate public.changes record in the same transaction as the write.

## Scaling and limits

The workspace endpoint reads the active memberships, grants and branch change timestamp. It then runs one statement for the requested view, with a second check on the active role and grants in that statement. The SQL table names come from the resource allowlist. Monetary values cross the JSON boundary as decimal strings. The dashboard aggregates journal balances, receipts, stock, expenses and attendance. The browser loads record details, lookup options and the global search index on demand.

Up to six views can stay in memory for fast navigation within 30 seconds. Changing branches or saving clears cached views. Realtime events are coalesced and a visible tab polls as a fallback. A matching version still requires authentication and current branch permissions. All business data changes must update the branch change marker in the same transaction so other tabs know to refresh. The service worker stores no business data.

Sales history, all expenses and salary payments request twelve rows at a time. Search, sorting, printing and exporting can load the full authorized list for that view. Other reports and the global search index can still grow with branch history. Review database load, response size and cold starts before enabling large properties. Exports are limited to 5,000 rows and the platform request limit. Use date filters for smaller exports. Avoid broad changes to roles without retesting document and financial visibility. Hosted authentication, delivery, isolated Supabase projects, concurrent network clients, backup recovery and production operations require live verification.