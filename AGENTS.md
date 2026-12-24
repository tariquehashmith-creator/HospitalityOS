# HospitalityOS
Read AGENTS.md and TASKS.md before changes in every session. Follow ROADMAP.md in order. Keep the checklist and phase history current. Run npm run lint, npm run typecheck, npm run test and npm run build before declaring a phase complete. Use strict TypeScript and npm. Keep credentials out of Git. Scope every query by verified membership, business and branch. Validate writes server-side. Use integer paise, immutable journals and transactional mutations. Use migrations for schema changes. Never run destructive changes against production. Keep seeds development-only. Follow the execution rules in TASKS.md.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
