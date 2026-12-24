# Security and recovery

Keep .env, database credentials, Supabase secret keys and cron secrets out of Git and client bundles. Use unique credentials per environment. Use private buckets and verify that no pre-existing public storage policies grant access to documents. Review RLS after every migration. Tables default to no client access. Supabase setup allows active users to read only their own membership and authorized branch signals. The server connection may bypass RLS, so every business operation still requires a tenant scope.

The server validates Supabase identity on protected requests. Writes verify origin, active membership and operation permissions. Use bounded session lifetimes and revoke sessions when staff leave. Deactivate membership on every assigned branch. Protect endpoints behind the trusted Vercel proxy, enable Supabase Auth abuse prevention and avoid logging personal data, tokens, request bodies, signed links and database connection strings.

## Default grants

| Role | Access |
| --- | --- |
| Owner, Super Admin | All capabilities within assigned branches |
| Partner | Business and financial read access and export, no private profiles |
| Manager | Operational approvals, finance, private staff data and exports |
| Accountant | Finance, expenses, inventory and staff payroll |
| Receptionist | Hotel and restaurant operations |
| Cashier | Restaurant entry and viewing |
| Employee | Housekeeping and room viewing |

Review permissions with the owner before rollout. Restrict accounts with private access. Keep invite links short-lived and only use verified company addresses. Document uploads are capped at 3 MB. JPEG and PNG files are decoded with a 24-megapixel limit and re-encoded without camera metadata. Profile photographs are reduced to at most 640 pixels per side. PDF validation checks a header and end marker and allows downloads only. These checks do not scan files for malware. Signed downloads expire in 60 seconds. Clean up orphan uploads after failed transactions. The server sends authorized data to the current device. Use managed devices and sign out on shared terminals.

## Recovery drill

1. Configure database backups and retention appropriate to the approved recovery objectives. Independently back up private storage with restricted access and encryption. Record backup identifiers, time and object manifests.
2. Restore to a disposable isolated project. Disable outbound mail and cron and use test secrets. Verify identity mapping, migration versions, RLS policies and sample document links.
3. Compare branch and table counts, outstanding balances, stock totals, trial balances and document counts with the backup snapshot. Check that every journal has lines and equal debit and credit sums. Run cross-branch denial and authorization checks.
4. Measure recovery time and record gaps. Have the owner review results before switching traffic. For an incident, isolate writes, preserve evidence, rotate affected secrets, revoke sessions and reconcile post-backup changes before reopening.

The lifecycle test dumps and reloads an isolated PGlite database, compares expenses, audits and balanced ledgers, and checks membership after restoration. A hosted restore and a separate private Storage recovery drill are still required for release.

Server request failures emit route patterns, request methods, route types and sanitized error digests via instrumentation.ts. Configure alert routing and retention on the chosen host before deployment.