# HospitalityOS

HospitalityOS combines restaurant service, hotel stays, inventory and staff pay with a branch ledger. Use Node 24 LTS, npm and a current browser.

## Run locally

For an already configured Supabase project, set NEXT_PUBLIC_APP_URL to http://localhost:3001 and run `npm run dev`. Open http://localhost:3001. On Windows, localhost can use IPv6 loopback when another app occupies IPv4 port 3001. Use the exact configured origin. This connects to live data and requires a Supabase Auth account. Leave hosted credentials unset when working directly with the sample. The browser test runner makes a fresh copy under .next and removes hosted configuration from its child process.

1. Run `npm ci`. Installation generates Prisma Client.
2. Leave database and Supabase variables unset for the sample workspace.
3. Run `npm run dev` and open http://localhost:3001. A new process seeds an in-memory PostgreSQL database with a fictional property. The first request can take several seconds. Reloading preserves changes until the process or development database restarts.

The sample grants local owner access, binds to loopback and skips Supabase. Do not expose it on a network or use it for real records. Invitations and document storage require the hosted configuration. Production has no sample fallback.

## Live updates

Use `npm run dev` for development or `npm run build` followed by `npm start` for the local production build. Both commands run Next.js and Socket.IO together on localhost port 3001 by default. Keep NEXT_PUBLIC_APP_URL consistent with the browser origin. The footer shows Live updates after a connection is authorized. Test with two windows on the same branch. A save in one window refreshes the active view in the other. A form that is already open keeps its draft while its options refresh.

## Workflows

- Use Quick add or the sidebar to open forms. Select a row for details, approvals, payments, history, attachments and documents. Search pages and records with Ctrl K.
- Add an expense for approval. Approval recognizes the expense and posts any initial payment. Further payments reduce the payable.
- For a room order, select Room account, choose an occupied booking and leave both payments at zero. Record guest payments from Reservations. Check-out records a return of the security deposit to the original account.
- Create master records before dependent records, such as room types before rooms, and guests before bookings. Create a customer from Sales History for a credit sale.
- Attendance and Payroll include batch actions for missing entries. Review draft payroll, attendance and recoveries before approval. Approval locks that employee’s month.
- Use Reports for date filters and exports. The branch selector changes the active branch. All monetary inputs are rupees with at most two decimals.

- Recurring Expenses supports daily, weekly and monthly schedules. Open a schedule to pause, resume or edit it. Each due expense awaits approval. The hosted scheduler runs separately from the development server.
- Open an employee to add a profile photo or document. Guest identification, purchase invoices and receipts stay in private Storage. A device with a camera can capture a receipt from the attachment form.
- Expiry Tracking lists dated purchases and subtracts supplier returns. Consumption and transfers are recorded by product and location. Confirm physical stock before disposal.
- Open Transactions for journal history. A supported source record also displays its associated debits, credits and reversals when the user has financial access.

## Verification

| Command | Purpose |
| --- | --- |
| `npm run check-hosted` | Read-only Supabase checks for email settings, private storage, RLS, anonymous access and Realtime |
| `npm run lint` | Next.js and TypeScript lint rules |
| `npm run typecheck` | Prisma generation and strict TypeScript |
| `npm run test` | Vitest and temporary PostgreSQL databases |
| `npm run e2e` | Playwright on port 3210 using local sample data |
| `npm run build` | Production compilation |
| `npm run check-env` | Hosted environment format checks |
| `npm run migrate` | Apply reviewed migrations to DIRECT_URL |
| `npm run setup-storage` | Create or verify the private documents bucket |
| `npm start` | Serve a configured production build |

Browser tests default to installed Microsoft Edge. For Chromium run `npx playwright install chromium` and set PLAYWRIGHT_CHANNEL to chromium. Only run browser tests against the disposable sample. See [Deployment](DEPLOYMENT.md), [Security](SECURITY.md), [Architecture](ARCHITECTURE.md), [Database](DATABASE.md), [Roadmap](ROADMAP.md) and [open requirements](TASKS.md).

## Start entering real data

Choose the intended branch and open **Administration → Application Settings → Review reset** as an Owner or Super Admin. Check the counts and the business and branch names. Each group counts database rows, including line items. Finish any open work, export reports you want to keep handy, then tick the acknowledgement, type the displayed phrase exactly and select **Reset branch**. Reopen the review if data changes before confirmation.

All members of this branch start with empty operational records and zero balances. Their logins, roles and activation status carry over, along with business settings. Accounts, departments and expense categories return to defaults. Date locks clear. Set up any rooms, stock, staff, opening balances and recurring expenses that you need. Other branches are unchanged.

The previous branch stays archived in the database. Its members lose access, scheduled expenses pause and uploaded files stay in storage. There is no in-app undo. A reset affects every deployment connected to this database. Use the isolated local test server to rehearse it.
