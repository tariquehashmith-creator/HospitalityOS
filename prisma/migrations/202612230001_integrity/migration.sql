-- Store payment account choices and booking price components for edits.
alter table expenses add column account uuid, add foreign key(branch_id,account) references accounts(branch_id,id);
alter table reservations add column extra bigint not null default 0, add column bed bigint not null default 0;
create index outstanding_purchases on purchases(branch_id,supplier,day);
create index on stock_movements(branch_id,product,location);
create index on payments(branch_id,ref);
create index on journal_entries(branch_id,ref);
create index on business_members(branch_id,active);
alter table accounts add constraint check_kind check (kind in ('Asset','Liability','Income','Expense','Equity','Cash','Bank','UPI'));
alter table sales add constraint valid_totals check(total>=paid and paid>=0);
alter table expenses add constraint valid_totals check(total>=paid and paid>=0);
alter table purchases add constraint valid_totals check(total>=paid and paid>=0);
alter table reservations add constraint valid_totals check(total>=paid and paid>=0 and deposit>=0);
alter table payroll add constraint valid_totals check(total>=paid and paid>=0);
alter table rooms add constraint positive_capacity check(capacity>0);
alter table payments add constraint positive_amount check(total>0);