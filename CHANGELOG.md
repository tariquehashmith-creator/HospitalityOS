# Development history

## Branch reset · 26 December 2026

Owners and Super Admins can review branch counts under Application Settings and confirm a fresh start. A transaction archives the old branch, pauses its recurring expenses and creates a clean branch under the original name. It preserves business settings, memberships and role assignments. Separate audit entries link the branches. The server checks permissions and the preview revision while holding the branch lock. Stale submissions require another review.

## Vercel preview configuration · 25 December 2026

Preview authentication uses the unique Vercel deployment domain. The origin check rejects other sites and fails closed when the domain is missing. Local and production deployments keep the configured app URL. The upload exclusions cover local data, generated clients, secrets and test artifacts.

The protected preview built successfully in Sydney. The initial empty static deployment has no production alias. Signed-out requests to the app and API redirected to Vercel authentication. The preview served the app, required an application session for workspace access, rejected a foreign origin and reached request validation after a database rate-limit query. No business records were changed. A full user login and email flows remain unverified on the preview. Lint, type checking, the build, 25 tests and 9 isolated browser tests passed locally.

## Live workspace and side panels · 24 December 2026

Sign-in and recovery forms now fit a 560-pixel desktop card. Entry, edit, detail, search and quick-add panels open at the right edge and fill small screens. Save and Cancel stay visible while form fields scroll. The panel keeps unsaved inputs when a lookup list refreshes.

The npm development and production commands start Next.js and Socket.IO together using server.mjs. The live endpoint issues one-time tickets scoped to verified branch membership. Successful operations, document uploads, permission changes, logout and recurring expense runs trigger refreshes. The active screen and its panel request updated data through the permission-checked API. Supabase signals and periodic revalidation remain available. No schema changes, new credentials or hosted deployment were needed.

Verification included lint, type checking, production build, 24 automated tests and nine isolated browser tests. Two independent browser sessions exchanged customer and sale updates with no manual refresh. The tests rejected unauthorized branch grants and reused tickets. Desktop and phone layout checks covered sign-in and sales entry. The new Socket.IO test used isolated sample data. The hosted project was left unchanged. A future hosted release must choose a persistent Socket.IO host or use the documented Supabase fallback.

## Local release review · 24 December 2026

The default development command and the local origin now use http://localhost:3001. The browser runner in scripts/test-server.mjs copies source files into an isolated directory under .next, removes hosted environment variables and uses the sample database on 3210. It refuses to reuse another server. The production build completed locally. No GitHub push, Vercel release, cron activation, or database migration ran.

### Application changes

- lib/recurring.ts and the scheduled route generate pending expenses, audit entries, notifications and change markers together. A branch lock and the existing unique key prevent duplicate daily charges. Generated entries have no staff identity. The form supports editing, pausing and resuming schedules.
- lib/documents.ts, the document route and employee details support private documents, photo replacement and signed previews. Uploaded images are decoded and re-encoded. The receipt form supports camera input. Document access is rechecked on the server.
- The inventory register tracks purchase dates, recorded expiry dates, supplier returns and a seven-day warning window. Quantities are net purchases. Consumption is not allocated to individual lots. Authorized finance users can inspect journal lines and reversals from related records.
- instrumentation.ts captures server error metadata. The release checklist, .vercelignore, environment template and read-only check-hosted command support later deployment. The existing schema and scheduled URL are unchanged.

### Verification

Local lint, type checking, production compilation, 24 automated checks and six browser workflows passed. The isolated database restore reproduced expenses, audit entries and balanced journals. Automated checks covered recurring retries and month ends, upload validation, profile replacement, signed preview authorization, expiry and credential flows. Email, token exchange and profile upload provider calls were simulated in these tests.

The authorized Supabase exercise used one disposable account, a temporary branch and two independent Edge contexts. Both sessions received the change within 4.2 seconds before polling. The updated business name persisted. A different branch was denied. Concurrent reservation attempts over separate transactions yielded one success and one conflict. A synthetic image uploaded directly to private Storage matched its download through an application-generated signed URL. Both sessions logged out and subsequent workspace access was denied. The temporary account, storage object, branch and related rows were removed and cleanup verified. No real email or permanent journal entry was created.

The read-only configuration check found public sign-up enabled. Resolve that setting for invite-only use before public rollout. Staging email delivery, session expiration, mobile camera behavior, hosted backup and Storage restoration, external alerts, cron execution and deployment remain open. See TASKS.md for local and hosted coverage.

## Workspace performance · 24 December 2026

The workspace API and lib/workspace.ts load authorized views with one membership query and one data statement. The dashboard aggregates financial, inventory and attendance data in PostgreSQL. Workspace navigation uses a bounded memory cache with revision checks. Lists in components/records.tsx page sales, expenses and salary payments on the server. Search, sorting and exports can still request the full list. The database, store, finance, sales and mutation helpers batch related reads and writes while retaining the branch lock, transaction and journal constraints. No schema migration or new environment variable is required.

Verified with lint, type checking, 17 Vitest tests, a production build and 5 Edge tests in an isolated development copy without hosted credentials. The browser suite used the API readiness endpoint after the first cold webpack run exceeded the dashboard timeout. A Supabase comparison on one temporary branch with a single paid sale measured 12.73 seconds for the prior membership checks and 40 sequential resource reads, 0.61–0.92 seconds for the new dashboard and 0.31 seconds for unchanged data. The sale took 3.75 seconds including branch locking and permission checks. The transaction was rolled back and the temporary membership was absent afterward. These measurements exclude browser rendering, authentication and network setup. Remaining checks include signed-in browser timings on representative branch data and live multi-client event delivery.

## Supabase connection · 23 December 2026

Connected the local app to the configured Supabase project via verified TLS. The project started with an empty public schema. Both Prisma migrations are applied. A migration command timed out during the second migration. After inspection, only two missing constraints were applied. Prisma recorded the migration as resolved after all three columns, five indexes and nine constraints were verified. Its subsequent status check reported the schema up to date.

Configured the private documents bucket via the Storage API, restricted browser grants, enabled RLS on all 51 public tables including Prisma history and published only branch change signals from this app. A rollback-only Prisma check exercised onboarding, a sale, journal creation and branch visibility under the authenticated database role. Verified no businesses, sales, journals or profiles remained. Anonymous sales access returned 401.

Email Auth is enabled. The owner must create the first account in Supabase Authentication and disable public registration for invite-only use. No account was created or email sent. Signed-in browser use, cross-tab delivery, upload/download and email workflows still require verification. The original preflight below predates this connection.

## 23 December 2026 · Local integration

Work resumed at Z:\Test\Ananta. The original empty workspace was initialized on 22 December. The review below describes local implementation by roadmap phase. It does not certify hosted release readiness. The same two SQL migrations provision a clean test database. The first establishes the schema, role grants, constraints, RLS and immutable records. The second adds payment account selection, booking price components and integrity checks. No hosted migration has run.

| Phase | Implemented and primary files | Database and validation | Remaining release checks and next step |
| --- | --- | --- | --- |
| 1 | Next.js shell, setup documents, access checks, invitation and recovery routes in app/api/auth and lib/auth.ts | Initial schema, membership and isolation tests | Verify hosted Auth and policies, then onboard |
| 2 | lib/setup.ts, components/workspace.tsx, dashboard.tsx, insights.tsx and global styles | Branch defaults, calendar filters and seeded charts | Test two live Realtime clients, then review ledger totals |
| 3 | lib/finance.ts and store.ts handle scoped transactions and integer paise | Deferred balance trigger, append-only lines, reversal and locking | Validate pooled transactions, then sales |
| 4 | lib/sales.ts handles sales, credit, refunds, splits and closing | Linked payments and allocation records, duplicate mode checks | Review invoice formats and day cutoff, then expenses |
| 5 | Expense review in lib/mutate.ts, private file route in app/api/document | Approval and partial payment tests, account link in second migration | Verify bucket access and receipt links, then hotel |
| 6 | lib/hotel.ts and room views in components/records.tsx | Reservation conflict, deposit and transfer scenarios. Second migration retains extra charges | Repeat concurrency with two hosted connections, then staff |
| 7 | Employee fields, history and uploads in lib/spec.ts and components/form.tsx | Employee, department, shift and private document tables | Review sensitive fields and hosted downloads, then payroll |
| 8 | lib/payroll.ts and components/team.tsx cover batch entry, leave, advances, payroll and approval | Unique payroll and attendance keys, earnings and partial payment tests | Obtain property-specific payroll policy approval, then inventory |
| 9 | lib/stock.ts handles stock movement, purchase cost, returns and supplier balances | Immutable movements and inventory tests | Review opening valuation and expiry processes, then partner accounts |
| 10 | components/reconcile.tsx and lib/reports.ts provide manual balance comparison, partners, trial balance and financial statements | Existing ledger tables, internal transfer and trial balance checks | Reconcile real opening balances, then reports |
| 11 | components/records.tsx, lib/render.tsx, app/api/export handle filters, sorting, print and files | Reads authorized snapshot, no new tables | Verify large files, multilingual fonts and business templates, then scheduled work |
| 12 | app/api/cron, vercel.json, public/sw.js and app/manifest.ts | Recurring expense uniqueness and branch signals | Test job delivery and installation on hosted mobile devices, then release checks |
| 13 | tests, e2e, scripts/check-env.mjs and .github/workflows/verify.yml | Local PostgreSQL, strict TypeScript and Playwright checks | Configure hosted services, load test, verify backup restore and monitoring, then approve release |

## Earlier configuration status before Supabase setup

Connect Supabase and set the values listed in .env.example. Select an authorized GitHub repository and Vercel project for preview and production. Follow DEPLOYMENT.md for the hosted checklist and SECURITY.md for a recovery drill. Sample mode is disposable and restricted to loopback. Hosted credentials, remote deployment, restore testing and external communications were not used.

## Verification on 23 December

The integrated application passed npm run lint, npm run typecheck, npm run test (15 tests in four files), npm run build and npm run e2e (four Playwright tests in Edge). The browser checks exercised every sidebar section for the sample owner, a sale, expense approval, financial report selectors, PDF and Excel downloads, mobile room navigation and two denied API requests. npm audit reported zero vulnerabilities at the last check. These are integrated local results. The gates were not run separately after every intermediate phase.

The hosted environment preflight reported seven unset values. Configure NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_APP_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, DATABASE_URL, DIRECT_URL and CRON_SECRET using the deployment guide. Git has no configured remote. The development server was run on port 3210. No external deployment or live credential verification was performed.