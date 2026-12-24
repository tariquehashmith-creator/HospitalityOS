create table businesses(id uuid primary key default gen_random_uuid(), name text not null,created_at timestamptz default now());
create table branches(id uuid primary key default gen_random_uuid(), business_id uuid not null references businesses, name text not null,unique(business_id,id),unique(business_id,name));
create table profiles(id uuid primary key, name text not null);
create table roles(name text primary key);
create table permissions(name text primary key);
create table role_permissions(role text references roles,permission text references permissions,primary key(role,permission));
create table business_members(id uuid primary key default gen_random_uuid(), business_id uuid not null, branch_id uuid not null, profile uuid references profiles not null,role text references roles not null,active boolean not null default true,foreign key(business_id,branch_id) references branches(business_id,id),unique(profile,branch_id));
create table rate_limits(key text primary key,hits integer,expires timestamptz);
create table changes(business_id uuid,branch_id uuid primary key,changed_at timestamptz default now(),foreign key(business_id,branch_id) references branches(business_id,id));
insert into roles values ('Super Admin'),('Owner'),('Partner'),('Manager'),('Accountant'),('Receptionist'),('Cashier'),('Employee');
insert into permissions values ('view'),('finance'),('export'),('restaurant'),('hotel'),('expenses'),('inventory'),('reports'),('create'),('edit'),('approve'),('cancel'),('private'),('employees'),('housekeeping'),('manage'),('settings');
insert into role_permissions values ('Super Admin','view'),('Super Admin','finance'),('Super Admin','export'),('Super Admin','restaurant'),('Super Admin','hotel'),('Super Admin','expenses'),('Super Admin','inventory'),('Super Admin','reports'),('Super Admin','create'),('Super Admin','edit'),('Super Admin','approve'),('Super Admin','cancel'),('Super Admin','private'),('Super Admin','employees'),('Super Admin','housekeeping'),('Super Admin','manage'),('Super Admin','settings');
insert into role_permissions values ('Owner','view'),('Owner','finance'),('Owner','export'),('Owner','restaurant'),('Owner','hotel'),('Owner','expenses'),('Owner','inventory'),('Owner','reports'),('Owner','create'),('Owner','edit'),('Owner','approve'),('Owner','cancel'),('Owner','private'),('Owner','employees'),('Owner','housekeeping'),('Owner','manage'),('Owner','settings');
insert into role_permissions values ('Partner','view'),('Partner','finance'),('Partner','export'),('Partner','restaurant'),('Partner','hotel'),('Partner','expenses'),('Partner','inventory'),('Partner','reports');
insert into role_permissions values ('Manager','view'),('Manager','create'),('Manager','edit'),('Manager','approve'),('Manager','cancel'),('Manager','export'),('Manager','finance'),('Manager','private'),('Manager','restaurant'),('Manager','hotel'),('Manager','expenses'),('Manager','employees'),('Manager','inventory'),('Manager','reports');
insert into role_permissions values ('Accountant','view'),('Accountant','create'),('Accountant','edit'),('Accountant','approve'),('Accountant','export'),('Accountant','finance'),('Accountant','private'),('Accountant','expenses'),('Accountant','employees'),('Accountant','inventory'),('Accountant','reports');
insert into role_permissions values ('Receptionist','view'),('Receptionist','create'),('Receptionist','edit'),('Receptionist','hotel'),('Receptionist','restaurant');
insert into role_permissions values ('Cashier','view'),('Cashier','create'),('Cashier','restaurant');
insert into role_permissions values ('Employee','view'),('Employee','housekeeping');
create table business_settings (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 timezone text default 'Asia/Kolkata',closing text default '00:00',prefix text default 'INV',gst bigint default 0,policy text default 'Calendar days',locked date,unique(branch_id),
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on business_settings(branch_id,day);
create table accounts (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 kind text not null,unique(branch_id,name),
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on accounts(branch_id,day);
create table partners (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 share bigint,
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on partners(branch_id,day);
create table customers (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 mobile text,email text,
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on customers(branch_id,day);
create table rooms (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 room_type uuid,capacity int,rate bigint,bed bigint,amenities text,unique(branch_id,name),
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on rooms(branch_id,day);
create table room_types (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 unique(branch_id,name),
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on room_types(branch_id,day);
create table guests (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 mobile text,email text,address text,
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on guests(branch_id,day);
create table reservations (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 room uuid not null,guest uuid not null,arrival date not null,departure date not null,adults int,children int,rate bigint,deposit bigint default 0,checked_in timestamptz,checked_out timestamptz,check(departure>arrival),
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on reservations(branch_id,day);
create table room_charges (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 booking uuid not null,category text,
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on room_charges(branch_id,day);
create table housekeeping_tasks (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 room uuid not null,assignee text,
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on housekeeping_tasks(branch_id,day);
create table sales (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 customer uuid,booking uuid,channel text,subtotal bigint,discount bigint,tax bigint,unique(branch_id,name),
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on sales(branch_id,day);
create table sale_items (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 sale uuid not null,qty bigint,price bigint,
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on sale_items(branch_id,day);
create table payments (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 method text,account uuid not null,ref uuid not null,
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on payments(branch_id,day);
create table payment_allocations (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 payment uuid not null,ref uuid not null,
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on payment_allocations(branch_id,day);
create table refunds (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 sale uuid not null,method text,
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on refunds(branch_id,day);
create table daily_closings (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 expected bigint,unique(branch_id,day),
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on daily_closings(branch_id,day);
create table expense_categories (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 unique(branch_id,name),
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on expense_categories(branch_id,day);
create table suppliers (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 mobile text,email text,address text,
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on suppliers(branch_id,day);
create table expenses (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 category uuid not null,supplier uuid,recurring uuid,unique(branch_id,day,recurring),
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on expenses(branch_id,day);
create table recurring_expenses (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 category uuid not null,supplier uuid,frequency text,
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on recurring_expenses(branch_id,day);
create table departments (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 unique(branch_id,name),
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on departments(branch_id,day);
create table shifts (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 start_time time,end_time time,weekly_off text,
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on shifts(branch_id,day);
create table employees (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 code text,mobile text,email text,dob date,address text,emergency text,department uuid,designation text,joined date,leaving date,employment text,salary bigint,wage bigint,overtime_rate bigint,bank text,shift uuid,unique(branch_id,code),
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on employees(branch_id,day);
create table employee_documents (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 employee uuid not null,path text,
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on employee_documents(branch_id,day);
create table attendance (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 employee uuid not null,start_time time,end_time time,overtime bigint,unique(branch_id,day,employee),
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on attendance(branch_id,day);
create table leave_requests (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 employee uuid not null,until date,category text,
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on leave_requests(branch_id,day);
create table payroll (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 employee uuid not null,period date not null,earned bigint,overtime bigint,bonus bigint,incentives bigint,allowances bigint,deductions bigint,recovery bigint,gross bigint,unique(branch_id,period,employee),
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on payroll(branch_id,day);
create table payroll_items (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 run uuid not null,
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on payroll_items(branch_id,day);
create table salary_advances (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 employee uuid not null,method text,
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on salary_advances(branch_id,day);
create table salary_payments (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 employee uuid not null,run uuid not null,payment uuid not null,method text,
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on salary_payments(branch_id,day);
create table product_categories (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 unique(branch_id,name),
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on product_categories(branch_id,day);
create table products (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 category uuid,unit text,minimum bigint,cost bigint,unique(branch_id,name),
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on products(branch_id,day);
create table purchases (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 supplier uuid not null,unique(branch_id,supplier,name),
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on purchases(branch_id,day);
create table purchase_items (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 purchase uuid not null,product uuid not null,qty bigint,cost bigint,expiry date,
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on purchase_items(branch_id,day);
create table stock_movements (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 product uuid not null,purchase uuid,qty bigint,location text,expiry date,
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on stock_movements(branch_id,day);
create table journal_entries (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 ref uuid not null,reverses uuid,unique(branch_id,reverses),
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on journal_entries(branch_id,day);
create table journal_lines (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 entry uuid not null,account uuid not null,debit bigint not null,credit bigint not null,check(debit>=0 and credit>=0 and (debit=0)<>(credit=0)),
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on journal_lines(branch_id,day);
create table partner_transactions (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 partner uuid not null,kind text,
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on partner_transactions(branch_id,day);
create table attachments (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 ref uuid,path text unique,resource text,
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on attachments(branch_id,day);
create table notifications (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 ref uuid,
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on notifications(branch_id,day);
create table audit_logs (
 id uuid primary key default gen_random_uuid(),business_id uuid not null,branch_id uuid not null,
 created_by uuid references profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 day date not null default current_date,name text not null,status text not null default 'Active',notes text,
 total bigint not null default 0,paid bigint not null default 0,
 ref uuid,request uuid,unique(branch_id,request),
 foreign key(business_id,branch_id) references branches(business_id,id),unique(branch_id,id)
);
create index on audit_logs(branch_id,day);
alter table rooms add foreign key(branch_id,room_type) references room_types(branch_id,id);
alter table reservations add foreign key(branch_id,room) references rooms(branch_id,id);
alter table reservations add foreign key(branch_id,guest) references guests(branch_id,id);
alter table room_charges add foreign key(branch_id,booking) references reservations(branch_id,id);
alter table housekeeping_tasks add foreign key(branch_id,room) references rooms(branch_id,id);
alter table sales add foreign key(branch_id,customer) references customers(branch_id,id);
alter table sales add foreign key(branch_id,booking) references reservations(branch_id,id);
alter table sale_items add foreign key(branch_id,sale) references sales(branch_id,id);
alter table payments add foreign key(branch_id,account) references accounts(branch_id,id);
alter table payment_allocations add foreign key(branch_id,payment) references payments(branch_id,id);
alter table refunds add foreign key(branch_id,sale) references sales(branch_id,id);
alter table expenses add foreign key(branch_id,category) references expense_categories(branch_id,id);
alter table expenses add foreign key(branch_id,supplier) references suppliers(branch_id,id);
alter table expenses add foreign key(branch_id,recurring) references recurring_expenses(branch_id,id);
alter table recurring_expenses add foreign key(branch_id,category) references expense_categories(branch_id,id);
alter table recurring_expenses add foreign key(branch_id,supplier) references suppliers(branch_id,id);
alter table employees add foreign key(branch_id,department) references departments(branch_id,id);
alter table employees add foreign key(branch_id,shift) references shifts(branch_id,id);
alter table employee_documents add foreign key(branch_id,employee) references employees(branch_id,id);
alter table attendance add foreign key(branch_id,employee) references employees(branch_id,id);
alter table leave_requests add foreign key(branch_id,employee) references employees(branch_id,id);
alter table payroll add foreign key(branch_id,employee) references employees(branch_id,id);
alter table payroll_items add foreign key(branch_id,run) references payroll(branch_id,id);
alter table salary_advances add foreign key(branch_id,employee) references employees(branch_id,id);
alter table salary_payments add foreign key(branch_id,employee) references employees(branch_id,id);
alter table salary_payments add foreign key(branch_id,run) references payroll(branch_id,id);
alter table salary_payments add foreign key(branch_id,payment) references payments(branch_id,id);
alter table products add foreign key(branch_id,category) references product_categories(branch_id,id);
alter table purchases add foreign key(branch_id,supplier) references suppliers(branch_id,id);
alter table purchase_items add foreign key(branch_id,purchase) references purchases(branch_id,id);
alter table purchase_items add foreign key(branch_id,product) references products(branch_id,id);
alter table stock_movements add foreign key(branch_id,product) references products(branch_id,id);
alter table stock_movements add foreign key(branch_id,purchase) references purchases(branch_id,id);
alter table journal_entries add foreign key(branch_id,reverses) references journal_entries(branch_id,id);
alter table journal_lines add foreign key(branch_id,entry) references journal_entries(branch_id,id);
alter table journal_lines add foreign key(branch_id,account) references accounts(branch_id,id);
alter table partner_transactions add foreign key(branch_id,partner) references partners(branch_id,id);
create index on journal_lines(branch_id,entry);
create index on reservations(branch_id,room,arrival,departure);
create function require_balance() returns trigger language plpgsql as $$
begin
 if not exists(select 1 from journal_lines where entry=new.id group by entry having sum(debit)=sum(credit)) then raise exception 'Unbalanced journal'; end if;
 return new;
end $$;
create constraint trigger balanced after insert on journal_entries deferrable initially deferred for each row execute function require_balance();
create function check_line() returns trigger language plpgsql as $$
begin
 if not exists(select 1 from journal_entries where id=new.entry and xmin=pg_current_xact_id()::text::xid) then raise exception 'Journal closed'; end if;
 return new;
end $$;
create trigger open_entry before insert on journal_lines for each row execute function check_line();
create function immutable() returns trigger language plpgsql as $$ begin raise exception 'Immutable record'; end $$;
create trigger immutable_row before update or delete on journal_lines for each row execute function immutable();
create trigger immutable_row before update or delete on journal_entries for each row execute function immutable();
create trigger immutable_row before update or delete on stock_movements for each row execute function immutable();
create trigger immutable_row before update or delete on audit_logs for each row execute function immutable();
create trigger immutable_row before update or delete on payments for each row execute function immutable();
create trigger immutable_row before update or delete on payment_allocations for each row execute function immutable();
create trigger immutable_row before update or delete on salary_payments for each row execute function immutable();
create trigger immutable_row before update or delete on refunds for each row execute function immutable();
alter table businesses enable row level security;
alter table branches enable row level security;
alter table profiles enable row level security;
alter table roles enable row level security;
alter table permissions enable row level security;
alter table role_permissions enable row level security;
alter table business_members enable row level security;
alter table rate_limits enable row level security;
alter table changes enable row level security;
alter table business_settings enable row level security;
alter table accounts enable row level security;
alter table partners enable row level security;
alter table customers enable row level security;
alter table rooms enable row level security;
alter table room_types enable row level security;
alter table guests enable row level security;
alter table reservations enable row level security;
alter table room_charges enable row level security;
alter table housekeeping_tasks enable row level security;
alter table sales enable row level security;
alter table sale_items enable row level security;
alter table payments enable row level security;
alter table payment_allocations enable row level security;
alter table refunds enable row level security;
alter table daily_closings enable row level security;
alter table expense_categories enable row level security;
alter table suppliers enable row level security;
alter table expenses enable row level security;
alter table recurring_expenses enable row level security;
alter table departments enable row level security;
alter table shifts enable row level security;
alter table employees enable row level security;
alter table employee_documents enable row level security;
alter table attendance enable row level security;
alter table leave_requests enable row level security;
alter table payroll enable row level security;
alter table payroll_items enable row level security;
alter table salary_advances enable row level security;
alter table salary_payments enable row level security;
alter table product_categories enable row level security;
alter table products enable row level security;
alter table purchases enable row level security;
alter table purchase_items enable row level security;
alter table stock_movements enable row level security;
alter table journal_entries enable row level security;
alter table journal_lines enable row level security;
alter table partner_transactions enable row level security;
alter table attachments enable row level security;
alter table notifications enable row level security;
alter table audit_logs enable row level security;

alter table expenses add column method text;
