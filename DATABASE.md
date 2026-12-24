# PostgreSQL data model

## Schema authority

Versioned SQL under prisma/migrations defines all tables, isolation keys, indexes, role grants and triggers. Prisma handles server transactions and parameter binding. The small Prisma schema maps the business and branch models. SQL-only tables use the typed store. Use `prisma migrate deploy` for approved migrations. Do not use schema push or generate a migration from the partial model. Add new migration directories to prisma/local.ts for PGlite integration tests. prisma/seed.ts only provisions disposable development records.

## Relationships

| Domain | Relationships |
| --- | --- |
| Access | businesses own branches. profiles use Supabase Auth UUIDs. business_members connects profiles and branches through roles. role_permissions grants permissions. |
| Sales | customers and optional reservations link to sales. sale_items contain descriptions, and refunds reference sales. Daily closings compare actual and ledger cash. |
| Lodging | room_types describe rooms. reservations link rooms to guests. room_charges distinguish restaurant transfers from room service. housekeeping_tasks track changes. |
| Purchases | suppliers link purchases and expenses. purchase_items and immutable stock_movements reference products. Locations separate warehouse and kitchen balances. |
| People | employees link to departments, shifts, attendance, leave_requests, salary_advances and payroll. payroll_items store components. salary_payments allocate payments to payroll runs. |
| Finance | journal_entries own journal_lines against accounts. payments and payment_allocations identify source documents. partners own capital transactions. |
| Administration | business_settings is unique per branch. attachments and employee_documents store private object references. changes contains only invalidation signals. notifications and audit_logs record operational events. |

Money is signed bigint paise. Quantities, rates expressed as percentages, and overtime hours use hundredths. Operational dates use PostgreSQL date and audit times use timestamptz. The UI defaults to Asia/Kolkata, en-IN and INR. The financial year begins in April.

The database validates branch ownership using composite keys. Before changes, the server locks the authorized branch and reads membership again. Reservation overlap uses half-open arrival and departure ranges within the transaction. All writers must use this protocol. Deferred triggers reject journals lacking balanced lines. Closed entries, stock history and posted payments are immutable. Corrections use offsetting entries. A client request UUID prevents a repeated mutation from posting twice.