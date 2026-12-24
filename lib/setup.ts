import { ensure, scope, type Query } from "./store"
export const chart: Record<string, string> = {
  Cash: "Asset",
  Bank: "Asset",
  UPI: "Asset",
  "Customer dues": "Asset",
  Inventory: "Asset",
  "Staff advances": "Asset",
  "Vendor dues": "Liability",
  "Salaries due": "Liability",
  "Guest advances": "Liability",
  Deposits: "Liability",
  "GST payable": "Liability",
  "Partner capital": "Equity",
  "Opening equity": "Equity",
  Withdrawals: "Equity",
  Restaurant: "Income",
  Rooms: "Income",
  "Other income": "Income",
  Operating: "Expense",
  Payroll: "Expense",
  "Stock used": "Expense",
  Wastage: "Expense",
}
export async function setup(q: Query, user: string, name: string, branch: string, business?: string) {
  ensure(name.trim() && branch.trim(), "Enter the business and branch names")
  await q("insert into profiles(id,name) values($1::uuid,$2) on conflict(id) do nothing returning id", [
    user,
    "Owner",
  ])
  if (business)
    ensure(
      (
        await q(
          "select id from business_members where business_id=$1::uuid and profile=$2::uuid and active and role in ('Owner','Super Admin')",
          [business, user],
        )
      ).length,
      "Owner required",
      403,
    )
  const org = business || (await q("insert into businesses(name) values($1) returning id", [name]))[0].id
  const id = (
    await q("insert into branches(business_id,name) values($1::uuid,$2) returning id", [org, branch])
  )[0].id
  await q(
    "insert into business_members(business_id,branch_id,profile,role) values($1::uuid,$2::uuid,$3::uuid,'Owner') returning id",
    [org, id, user],
  )
  const s = await scope(q, user, id)
  await s.add("business_settings", { name })
  for (const [table, items] of Object.entries({
    accounts: Object.keys(chart),
    departments: [
      "Management",
      "Kitchen",
      "Service",
      "Reception",
      "Housekeeping",
      "Maintenance",
      "Security",
      "Accounts",
    ],
    expense_categories: [
      "Vegetables",
      "Fruits",
      "Chicken and meat",
      "Seafood",
      "Groceries",
      "Dairy products",
      "Beverages",
      "Cooking oil",
      "Gas cylinders",
      "Electricity",
      "Water",
      "Internet",
      "Employee salaries",
      "Staff food",
      "Rent",
      "Maintenance",
      "Housekeeping",
      "Laundry",
      "Transportation",
      "Marketing",
      "Equipment",
      "Government fees",
      "Miscellaneous",
    ],
  })) {
    await q(
      `insert into ${table}(business_id,branch_id,created_by,name${table === "accounts" ? ",kind" : ""}) select $1::uuid,$2::uuid,$3::uuid,key${table === "accounts" ? ",value" : ""} from jsonb_each_text($4::jsonb) returning id`,
      [
        org,
        id,
        user,
        JSON.stringify(table === "accounts" ? chart : Object.fromEntries(items.map((x) => [x, x]))),
      ],
    )
  }
  await s.log(crypto.randomUUID(), "Branch created", id)
  return s
}
