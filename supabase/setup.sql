-- Run after Prisma migrations. Provision documents via the Storage API.
begin;
-- This application reads and writes operational records through Prisma only.
-- RLS alone cannot restrict table-level privileges such as TRUNCATE.
revoke all on table
  public.businesses,
  public.branches,
  public.profiles,
  public.roles,
  public.permissions,
  public.role_permissions,
  public.rate_limits,
  public.business_settings,
  public.accounts,
  public.partners,
  public.customers,
  public.rooms,
  public.room_types,
  public.guests,
  public.reservations,
  public.room_charges,
  public.housekeeping_tasks,
  public.sales,
  public.sale_items,
  public.payments,
  public.payment_allocations,
  public.refunds,
  public.daily_closings,
  public.expense_categories,
  public.suppliers,
  public.expenses,
  public.recurring_expenses,
  public.departments,
  public.shifts,
  public.employees,
  public.employee_documents,
  public.attendance,
  public.leave_requests,
  public.payroll,
  public.payroll_items,
  public.salary_advances,
  public.salary_payments,
  public.product_categories,
  public.products,
  public.purchases,
  public.purchase_items,
  public.stock_movements,
  public.journal_entries,
  public.journal_lines,
  public.partner_transactions,
  public.attachments,
  public.notifications,
  public.audit_logs
from public, anon, authenticated;
alter table public._prisma_migrations enable row level security;
revoke all on table public._prisma_migrations from public, anon, authenticated;
-- The application uses server-side Prisma. Only these two tables need
-- browser access for RLS-protected Realtime invalidation.
revoke all on table public.business_members, public.changes from public, anon, authenticated;
grant select on public.changes, public.business_members to authenticated;

do $$
begin
  if not exists (select from pg_policies where schemaname='public' and tablename='business_members' and policyname='self_membership') then
    create policy self_membership on public.business_members for select to authenticated
      using (profile = (select auth.uid()) and active);
  end if;
  if not exists (select from pg_policies where schemaname='public' and tablename='changes' and policyname='branch_signals') then
    create policy branch_signals on public.changes for select to authenticated
      using (exists (select from public.business_members m where m.profile=(select auth.uid()) and m.branch_id=changes.branch_id and m.business_id=changes.business_id and m.active));
  end if;
  if not exists (select from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='changes') then
    alter publication supabase_realtime add table public.changes;
  end if;
end $$;
commit;