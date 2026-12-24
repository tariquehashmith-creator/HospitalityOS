import { type Query } from "./store"
import { today } from "./spec"

// The same branch lock serializes edits and scheduled runs. System actions have no profile.
export async function runRecurring(q: Query, business: string, branch: string, asOf?: string) {
  const [settings] = await q(
    `select s.timezone,s.closing,s.locked
    from branches b join business_settings s on s.business_id=b.business_id and s.branch_id=b.id
    where b.business_id=$1::uuid and b.id=$2::uuid for update of b`,
    [business, branch],
  )
  if (!settings) return 0
  const date = asOf ?? today(settings.timezone, settings.closing)
  if (settings.locked && date <= settings.locked) return 0
  const [row] = await q(
    `with due as (
    insert into expenses(business_id,branch_id,day,name,total,category,supplier,recurring,status,method,notes)
      select business_id,branch_id,$3::date,name,total,category,supplier,id,'Pending','Cash',notes
      from recurring_expenses
      where business_id=$1::uuid and branch_id=$2::uuid and status='Active'
        and day <= $3::date and total>0 and (
          frequency='Daily' or (frequency='Weekly' and ($3::date-day)%7=0) or
          (frequency='Monthly' and extract(day from $3::date) = least(extract(day from day),
            extract(day from (date_trunc('month',$3::date)+interval '1 month - 1 day')))))
      on conflict (branch_id,day,recurring) do nothing returning *
  ), notices as (
    insert into notifications(business_id,branch_id,day,name,ref)
      select business_id,branch_id,day,'Review expense · '||name,id from due
  ), audit as (
    insert into audit_logs(business_id,branch_id,day,name,ref,request)
      select business_id,branch_id,day,'Recurring expense',id,gen_random_uuid() from due
  ), signals as (
    insert into changes(business_id,branch_id)
      select distinct business_id,branch_id from due
      on conflict(branch_id) do update set changed_at=clock_timestamp()
  ) select count(*) as generated from due`,
    [business, branch, date],
  )
  return Number(row.generated)
}
