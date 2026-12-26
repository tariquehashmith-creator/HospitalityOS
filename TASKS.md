# Implementation checklist
Checked items have a local implementation. Open items include hosted verification and partial features. See CHANGELOG.md for the phase review and remaining release gates.

## Local verification and hosted release checks

- [x] Review and reset a single branch with owner confirmation, preserving immutable history

- [x] Validate the generated Vercel preview origin for writes and email redirects
- [x] Verify the protected Vercel deployment and its live Supabase database connection

- [x] Wider account forms and responsive side panels for adding, editing and inspecting records
- [x] Same-origin Socket.IO connections with single-use branch authorization
- [x] Send refresh notifications after committed changes, including batches, uploads and scheduled expenses

- [x] Run development on localhost port 3001 and isolate browser tests on 3210
- [x] Check Supabase password login, HttpOnly cookies, logout and denial after logout
- [x] Verify hosted persistence and delivery in two independent browser sessions
- [x] Verify a private test upload and signed download with matching bytes
- [x] Exercise invitation and recovery handlers with mocked email and token responses
- [x] Verify the recurring scheduler in isolated PostgreSQL and restore a local backup
- [x] Capture sanitized server request errors
- [ ] Disable public sign-up on the intended invite-only project and verify the release check again
- [ ] Verify actual invite and recovery email delivery and expiry in a staging project
- [ ] Verify staff photo and camera capture on representative devices with production policy settings
- [ ] Restore a separate hosted backup and private files, then reconcile results
- [ ] Configure hosted monitoring and alert delivery

# 1. TECHNOLOGY STACK

Use the latest stable, mutually compatible versions of:

- [x] Next.js with App Router
- [x] TypeScript with strict mode
- [x] React
- [x] Tailwind CSS
- [x] shadcn/ui
- [x] Lucide React icons
- [x] Supabase PostgreSQL
- [x] Supabase Authentication
- [x] Supabase Storage
- [x] Supabase Realtime
- [x] Prisma ORM
- [x] React Hook Form
- [x] Zod
- [x] TanStack Table
- [x] Recharts
- [x] React PDF
- [x] ExcelJS
- [x] date-fns
- [x] Sonner notifications
- [x] Vitest
- [x] Playwright
- [x] Vercel Hosting (protected preview)
- [ ] Vercel Cron Jobs
- [x] GitHub

Use npm as the package manager.

Check current official documentation before implementing
version-sensitive APIs.

Do not require a dedicated VPS or Docker in production.

---

# 2. PROJECT DOCUMENTATION

Before implementation, create these files:

- [x] AGENTS.md — permanent project instructions and conventions
- [x] README.md — project setup and commands
- [x] ROADMAP.md — complete development roadmap
- [x] TASKS.md — detailed feature checklist
- [x] DATABASE.md — database architecture and relationships
- [x] ARCHITECTURE.md — application architecture
- [x] DEPLOYMENT.md — Vercel deployment instructions
- [x] SECURITY.md — security and permission requirements
- [x] CHANGELOG.md — development history
- [x] .env.example — required environment variables

Keep these documents updated throughout development.

Every new Codex session must read AGENTS.md and TASKS.md
before making changes.

---

# 3. UI/UX DESIGN

Create a premium, modern, professional SaaS dashboard inspired
by the design quality of Linear, Stripe and Vercel.

Design requirements:

- [x] Clean white and light-gray backgrounds
- [x] Dark charcoal collapsible sidebar
- [x] Emerald green primary accent
- [x] Subtle borders and shadows
- [x] Modern typography using Inter or Geist
- [x] Consistent spacing
- [x] Professional financial dashboard
- [x] Responsive layouts
- [x] Mobile-first design
- [x] Light and dark modes
- [x] Smooth transitions
- [x] Loading skeletons
- [x] Empty states
- [x] Error states
- [x] Confirmation dialogs
- [x] Searchable dropdowns
- [x] Advanced data tables
- [x] Load authorized workspace views on demand and aggregate dashboard data in PostgreSQL
- [x] Page sales history, all expenses and salary payments on the server
- [x] Revalidate in-memory views against branch changes and permissions
- [x] Batch journal lines, payment allocations and audit notifications in transactions
- [x] Pagination
- [x] Sorting and filtering
- [x] Date range selectors
- [x] Toast notifications
- [x] Breadcrumb navigation
- [x] Global search
- [x] Quick-add transaction button

Avoid excessive gradients, oversized cards, unnecessary
decorations and excessive animations.

Every button, form, filter and navigation item must work.

Do not create decorative functionality or fake integrations.

---

# 4. APPLICATION NAVIGATION

Create the following sidebar navigation:

Dashboard

Restaurant
- [x] Sales Overview
- [x] Add Sale
- [x] Sales History
- [x] Customer Credit
- [x] Daily Closing

Hotel
- [x] Room Dashboard
- [x] Room Management
- [x] Reservations
- [x] Booking Calendar
- [x] Check-in
- [x] Check-out
- [x] Guest Directory
- [x] Housekeeping

Expenses
- [x] Expense Overview
- [x] Add Expense
- [x] All Expenses
- [x] Expense Categories
- [x] Recurring Expenses

Employees
- [x] Employee Directory
- [x] Add Employee
- [x] Attendance
- [x] Leave Management
- [x] Salary Advances
- [x] Payroll
- [x] Salary Payments
- [x] Salary Slips

Inventory
- [x] Stock Overview
- [x] Products
- [x] Purchases
- [x] Suppliers
- [x] Stock Consumption
- [x] Wastage
- [x] Low Stock Alerts

Finance
- [x] Cashbook
- [x] Bank Accounts
- [x] Transactions
- [x] Customer Outstanding
- [x] Vendor Outstanding
- [x] Partner Accounts
- [x] Investments
- [x] Withdrawals
- [x] Profit and Loss

Reports
- [x] Sales Reports
- [x] Room Reports
- [x] Expense Reports
- [x] Employee Reports
- [x] Payroll Reports
- [x] Inventory Reports
- [x] Financial Reports

Administration
- [x] Notifications
- [x] Activity Logs
- [x] User Management
- [x] Roles and Permissions
- [x] Business Settings
- [x] Application Settings

---

# 5. AUTHENTICATION AND USER MANAGEMENT

Implement Supabase Authentication.

Features:

- [x] Email and password login
- [x] Forgot password
- [x] Reset password
- [x] Secure session management
- [x] Protected routes
- [x] Invite-based staff registration
- [x] Logout
- [x] User profile management
- [x] Password change
- [x] Account activation and deactivation

Implement role-based access control.

Roles:

1. Super Admin
2. Owner
3. Partner
4. Manager
5. Accountant
6. Receptionist
7. Cashier
8. Employee

Implement granular permissions for:

- [x] View
- [x] Create
- [x] Edit
- [x] Approve
- [x] Cancel
- [x] Export
- [x] Manage users
- [x] Access financial information
- [x] Access private employee information

Enforce permissions on the server for every request.

Support multiple businesses and branches through proper
database relationships and business-level data isolation.

---

# 6. DASHBOARD

Create a real-time business dashboard.

Summary cards:

- [x] Today's total revenue
- [x] Restaurant sales
- [x] Room sales
- [x] Total expenses
- [x] Estimated operating profit
- [x] Cash balance
- [x] Bank balance
- [x] Pending customer payments
- [x] Pending vendor payments
- [x] Pending employee salaries
- [x] Total employees
- [x] Employees present today
- [x] Available rooms
- [x] Occupied rooms
- [x] Room occupancy percentage

Charts:

- [x] Revenue versus expenses
- [x] Daily sales trends
- [x] Monthly profit and loss
- [x] Restaurant versus room revenue
- [x] Expense category distribution
- [x] Payment method distribution
- [x] Room occupancy trends

Dashboard widgets:

- [x] Recent transactions
- [x] Upcoming reservations
- [x] Today's check-ins
- [x] Today's check-outs
- [x] Pending approvals
- [x] Low stock alerts
- [x] Upcoming salary payments
- [x] Recent employee activity

Date filters:

- [x] Today
- [x] Yesterday
- [x] This week
- [x] Last week
- [x] This month
- [x] Last month
- [x] This year
- [x] Custom date range

All metrics must be calculated from actual database records.

---

# 7. RESTAURANT SALES MANAGEMENT

Implement:

- [x] Individual sale entry
- [x] Daily consolidated sales entry
- [x] Invoice number generation
- [x] Dine-in sales
- [x] Takeaway sales
- [x] Delivery sales
- [x] Swiggy sales
- [x] Zomato sales
- [x] Room-linked restaurant orders
- [x] Customer details
- [x] Discounts
- [x] Taxes
- [x] Refunds
- [x] Sales cancellation
- [x] Partial payments
- [x] Split payments
- [x] Customer credit
- [x] Payment history
- [x] Receipt generation
- [x] Sales notes
- [x] Daily cash closing

Payment methods:

- [x] Cash
- [x] UPI
- [x] Credit card
- [x] Debit card
- [x] Bank transfer
- [x] Online payment
- [x] Customer credit
- [x] Room account

Prevent duplicate revenue when transferring restaurant
charges to a guest's room account.

Prevent double counting between individual sales and
consolidated daily sales.

---

# 8. HOTEL AND ROOM MANAGEMENT

Implement:

- [x] Add, edit and deactivate rooms
- [x] Room number
- [x] Room category
- [x] Room capacity
- [x] Base room price
- [x] Custom pricing
- [x] Extra bed charges
- [x] Room amenities
- [x] Room availability calendar
- [x] Guest registration
- [x] Advance reservations
- [x] Walk-in bookings
- [x] Check-in and check-out
- [x] Booking modification
- [x] Booking cancellation
- [x] Advance payments
- [x] Security deposits
- [x] Outstanding payments
- [x] Additional charges
- [x] Restaurant bill transfers
- [x] Room service charges
- [x] Guest invoice generation
- [x] Booking history
- [x] Housekeeping management

Room statuses:

- [x] Available
- [x] Reserved
- [x] Occupied
- [x] Cleaning
- [x] Maintenance
- [x] Out of service

Guest information:

- [x] Full name
- [x] Mobile number
- [x] Email
- [x] Address
- [x] Number of adults
- [x] Number of children
- [x] Check-in date and time
- [x] Check-out date and time
- [x] Identification document where required
- [x] Special requests

Create a visual room grid with color-coded statuses.

Prevent overlapping reservations using database-level
constraints or transactional concurrency controls.

Treat refundable deposits and advance payments correctly
in financial reporting.

---

# 9. EXPENSE MANAGEMENT

Implement:

- [x] Add expense
- [x] Edit expense
- [x] Expense approval
- [x] Expense rejection
- [x] Expense cancellation
- [x] Recurring expenses
- [x] Vendor association
- [x] Bill and receipt uploads
- [x] Expense notes
- [x] Payment method
- [x] Payment account
- [x] Paid and unpaid status
- [x] Partial payments
- [x] Expense history
- [x] Category-wise reports

Default expense categories:

- [x] Vegetables
- [x] Fruits
- [x] Chicken and meat
- [x] Seafood
- [x] Groceries
- [x] Dairy products
- [x] Beverages
- [x] Cooking oil
- [x] Gas cylinders
- [x] Electricity
- [x] Water
- [x] Internet
- [x] Employee salaries
- [x] Staff food
- [x] Rent
- [x] Maintenance
- [x] Housekeeping
- [x] Laundry
- [x] Transportation
- [x] Marketing
- [x] Equipment
- [x] Government fees
- [x] Miscellaneous

Allow administrators to create custom expense categories.

---

# 10. EMPLOYEE MANAGEMENT

Create a complete employee management system.

Employee profile:

- [x] Employee ID
- [x] Profile photograph
- [x] Full name
- [x] Mobile number
- [x] Email
- [x] Date of birth
- [x] Address
- [x] Emergency contact
- [x] Department
- [x] Designation
- [x] Joining date
- [x] Leaving date
- [x] Employment status
- [x] Employment type
- [x] Monthly salary
- [x] Daily wage
- [x] Overtime rate
- [x] Bank account details
- [x] Documents
- [x] Notes

Default departments:

- [x] Management
- [x] Kitchen
- [x] Service
- [x] Reception
- [x] Housekeeping
- [x] Maintenance
- [x] Security
- [x] Accounts

Each employee profile must display:

- [x] Personal details
- [x] Attendance history
- [x] Salary history
- [x] Advances
- [x] Outstanding salary
- [x] Leave history
- [x] Documents
- [x] Activity history

Restrict sensitive employee data to authorized users.

---

# 11. ATTENDANCE AND LEAVE

Implement:

- [x] Daily attendance
- [x] Bulk attendance marking
- [x] Monthly attendance calendar
- [x] Check-in and check-out
- [x] Working hours
- [x] Overtime
- [x] Shift management
- [x] Weekly holidays
- [x] Leave requests
- [x] Leave approval and rejection
- [x] Attendance corrections with audit logs

Attendance statuses:

- [x] Present
- [x] Absent
- [x] Half day
- [x] Paid leave
- [x] Unpaid leave
- [x] Weekly off
- [x] Holiday

---

# 12. PAYROLL AND SALARY MANAGEMENT

Implement automatic monthly payroll calculation.

Features:

- [x] Monthly salary
- [x] Daily wage
- [x] Configurable salary calculation policy
- [x] Payable working days
- [x] Paid leave
- [x] Unpaid leave
- [x] Overtime
- [x] Bonuses
- [x] Incentives
- [x] Allowances
- [x] Salary advances
- [x] Deductions
- [x] Previous outstanding salary
- [x] Partial salary payments
- [x] Full salary payments
- [x] Salary payment history
- [x] Monthly payroll generation
- [x] Payroll approval
- [x] Payroll locking
- [x] PDF salary slips

Calculate:

Gross earnings =
Earned base salary + overtime + bonuses + allowances

Net salary =
Gross earnings - authorized deductions - advance recovery

Total outstanding =
Previous unpaid salary + current net salary
- [x] payments allocated to outstanding balances

Maintain employee-wise and month-wise payment records.

Show clearly:

- [x] Salary earned
- [x] Salary paid
- [x] Salary pending
- [x] Advances issued
- [x] Advances recovered
- [x] Payment date
- [x] Payment method

Prevent duplicate payroll generation.

Do not count salary advances twice as expenses.

Make payroll policies configurable and avoid hardcoding
unverified statutory deductions.

---

# 13. INVENTORY MANAGEMENT

Implement:

- [x] Product management
- [x] Product categories
- [x] Units of measurement
- [x] Opening stock
- [x] Purchase entries
- [x] Purchase returns
- [x] Stock consumption
- [x] Stock adjustments
- [x] Stock transfers
- [x] Kitchen wastage
- [x] Expiry tracking
- [x] Minimum stock levels
- [x] Low stock alerts
- [x] Inventory valuation
- [x] Supplier management
- [x] Purchase invoice uploads
- [x] Supplier payment history

Supported units:

- [x] Kilogram
- [x] Gram
- [x] Litre
- [x] Millilitre
- [x] Piece
- [x] Packet
- [x] Box
- [x] Bottle
- [x] Dozen

Maintain an immutable stock movement history.

---

# 14. FINANCE AND ACCOUNTING

Implement a double-entry accounting foundation.

Features:

- [x] Chart of accounts
- [x] Cash accounts
- [x] Bank accounts
- [x] UPI accounts
- [x] Opening balances
- [x] Closing balances
- [x] Income transactions
- [x] Expense transactions
- [x] Account transfers
- [x] Customer receivables
- [x] Vendor payables
- [x] Salary payable
- [x] Partner capital
- [x] Partner withdrawals
- [x] Partner contributions
- [x] Configurable profit-sharing percentages
- [x] Journal entries
- [x] General ledger
- [x] Trial balance
- [x] Profit and loss statement
- [x] Balance sheet
- [x] Cash flow report

Financial rules:

- [x] Every posted journal entry must balance.
- [x] Use precise monetary values.
- [x] Never use floating-point arithmetic for money.
- [x] Store INR amounts using integer paise or exact decimals.
- [x] Separate revenue from cash collections.
- [x] Separate expenses from payment settlements.
- [x] Separate partner withdrawals from business expenses.
- [x] Separate customer advances from recognized revenue.
- [x] Prevent duplicate transaction posting.
- [x] Use database transactions for financial operations.
- [x] Use reversal entries for posted transaction corrections.
- [x] Support financial period locking.
- [x] Maintain complete transaction history.

All modules must integrate with the accounting system.

---

# 15. REPORTS AND EXPORTS

Create reports for:

- [x] Daily business summary
- [x] Restaurant sales
- [x] Hotel revenue
- [x] Room occupancy
- [x] Expense categories
- [x] Employee attendance
- [x] Salary payments
- [x] Outstanding salaries
- [x] Customer outstanding
- [x] Vendor outstanding
- [x] Partner accounts
- [x] Inventory
- [x] Purchases
- [x] Profit and loss
- [x] Cash flow
- [x] Monthly business performance
- [x] Yearly business performance

Every applicable report must support:

- [x] Date range filters
- [x] Branch filters
- [x] Search
- [x] Sorting
- [x] Pagination
- [x] PDF export
- [x] Excel export
- [x] Print-friendly layout

---

# 16. DATABASE ARCHITECTURE

Design normalized PostgreSQL tables with appropriate
relationships, constraints, indexes and migrations.

Include at minimum:

- [x] businesses
- [x] branches
- [x] profiles
- [x] business_members
- [x] roles
- [x] permissions
- [x] role_permissions
- [x] partners
- [x] customers
- [x] sales
- [x] sale_items
- [x] payments
- [x] payment_allocations
- [x] refunds
- [x] daily_closings
- [x] rooms
- [x] room_types
- [x] reservations
- [x] guests
- [x] room_charges
- [x] housekeeping_tasks
- [x] expenses
- [x] expense_categories
- [x] recurring_expenses
- [x] employees
- [x] employee_documents
- [x] departments
- [x] shifts
- [x] attendance
- [x] leave_requests
- [x] payroll
- [x] payroll_items
- [x] salary_advances
- [x] salary_payments
- [x] products
- [x] product_categories
- [x] suppliers
- [x] purchases
- [x] purchase_items
- [x] stock_movements
- [x] accounts
- [x] journal_entries
- [x] journal_lines
- [x] partner_transactions
- [x] attachments
- [x] notifications
- [x] audit_logs
- [x] business_settings

Use UUID primary keys where appropriate.

Include business_id, branch_id, created_at, updated_at,
created_by and other audit fields where applicable.

Enforce business-level and branch-level isolation.

Create realistic development seed data separately from
production migrations.

---

# 17. SECURITY

Implement:

- [x] Supabase Row Level Security on exposed tables
- [x] Server-side authorization
- [x] Business-level data isolation
- [x] Input validation using Zod
- [x] Secure authentication cookies
- [x] Rate limiting
- [x] Secure file upload validation
- [x] Private storage buckets
- [x] Temporary signed URLs
- [ ] Sensitive data protection
- [x] Audit logs
- [ ] Session expiration
- [x] Protection against unauthorized API access
- [x] Protection against duplicate submissions
- [x] Database backup and recovery procedures

Never expose database credentials or Supabase secret keys
to the browser.

Ensure Prisma operations enforce tenant isolation even
when the database connection bypasses RLS.

Restrict access to guest documents, employee documents,
salary records and bank details.

Do not log sensitive personal information or credentials.

---

# 18. VERCEL DEPLOYMENT

The entire application must be Vercel-compatible.

Requirements:

- [x] Serverless-compatible backend
- [x] Supabase PostgreSQL connection pooling
- [x] Separate database migration connection
- [x] Supabase Storage for persistent uploads
- [x] No persistent local filesystem dependency
- [ ] Vercel Cron Jobs for scheduled tasks
- [x] Authenticated and idempotent cron endpoints
- [ ] Separate development, preview and production environments
- [ ] GitHub integration
- [ ] Automatic preview deployments
- [x] Production build validation
- [x] Environment variable validation
- [ ] Error monitoring
- [x] Controlled database migrations

Create .env.example with relevant variables:

NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
DATABASE_URL=
DIRECT_URL=
NEXT_PUBLIC_APP_URL=
NEXT_PUBLIC_APP_NAME=HospitalityOS
CRON_SECRET=

Use additional environment variables if required.

Create vercel.json only where necessary.

Never commit actual credentials.

---

# 19. INDIAN BUSINESS SETTINGS

Default configuration:

- [x] Currency: INR
- [x] Currency symbol: ₹
- [x] Locale: en-IN
- [x] Timezone: Asia/Kolkata
- [x] Date format: DD/MM/YYYY
- [x] Financial year: April to March
- [x] Indian number formatting
- [x] Configurable GST settings
- [x] Configurable invoice numbering
- [x] Configurable business day closing time

Allow administrators to change business settings.

Store timestamps consistently and display them in the
configured business timezone.

---

# 20. MOBILE AND PWA

Make the application installable as a Progressive Web App.

Implement:

- [x] Responsive mobile layouts
- [x] Mobile navigation
- [x] Touch-friendly controls
- [x] Quick sale entry
- [x] Quick expense entry
- [x] Mobile attendance marking
- [x] Mobile room management
- [x] Camera-based receipt uploads
- [x] Web app manifest
- [x] Installable application icons
- [x] Connection status indicators

Do not cache sensitive financial or employee information
in an insecure service worker cache.

---

# 21. TESTING AND QUALITY

Implement automated tests for:

- [x] Authentication
- [x] Role permissions
- [x] Business data isolation
- [x] Sales calculations
- [x] Expense calculations
- [x] Payroll calculations
- [x] Salary advances
- [x] Partial payments
- [x] Room availability
- [x] Concurrent booking prevention
- [x] Inventory calculations
- [x] Accounting journal balancing
- [x] Dashboard calculations
- [x] Report accuracy

Before completing each phase run:

- [x] npm run lint
- [x] npm run typecheck
- [x] npm run test
- [x] npm run build

Create the necessary npm scripts.

Fix all errors before marking a phase complete.

Do not disable TypeScript, ESLint or security checks
to bypass errors.

---

# 22. DEVELOPMENT PHASES

Phase 1:
Project initialization, documentation, database foundation,
authentication, permissions, responsive layout and
Vercel configuration.

Phase 2:
Business settings, onboarding, dashboard and navigation.

Phase 3:
Accounting foundation, accounts and journal entries.

Phase 4:
Restaurant sales, payments and daily closing.

Phase 5:
Expense management and receipt uploads.

Phase 6:
Hotel rooms, reservations, guests and billing.

Phase 7:
Employee profiles, documents and departments.

Phase 8:
Attendance, leave management, payroll and salary slips.

Phase 9:
Inventory, purchases and supplier management.

Phase 10:
Partner accounts, financial statements and reconciliation.

Phase 11:
Reports, analytics, PDF and Excel exports.

Phase 12:
Notifications, scheduled tasks and PWA support.

Phase 13:
Security review, automated testing, optimization,
backup verification and production deployment preparation.

---

# 23. EXECUTION RULES

1. Inspect the existing repository before making changes.
2. If the repository is empty, initialize the project.
3. Create project documentation and development checklists.
4. Start implementing Phase 1 immediately.
5. Continue through subsequent phases in order.
6. Do not stop after creating documentation.
7. Do not stop after creating frontend screens.
8. Implement actual backend logic and database integration.
9. Do not leave non-functional buttons or placeholder pages.
10. Use reusable components and maintainable architecture.
11. Preserve existing working functionality.
12. Update TASKS.md after every completed feature.
13. Update CHANGELOG.md after every completed phase.
14. Run tests and production builds regularly.
15. Fix errors before moving forward.
16. If credentials are missing, continue all independent work
    and document the required configuration.
17. Never fabricate successful tests or deployments.
18. Do not perform destructive production database operations.
19. Make reasonable technical decisions independently.
20. Avoid unnecessary paid third-party services.
21. Continue working until the application is complete
    or a genuine external blocker prevents further progress.

At the end of each development phase, summarize:

- [x] Features completed
- [x] Files created or modified
- [x] Database changes
- [x] Tests executed
- [x] Build status
- [x] Pending tasks
- [x] Required external configuration
- [x] Next development phase

Keep the application deployable throughout development.
