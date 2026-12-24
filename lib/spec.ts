import type { Table, Row } from "./store"
export const navigation: { name: string; pages: Record<string, string> }[] = [
  {
    name: "Restaurant",
    pages: {
      "Sales Overview": "sales",
      "Add Sale": "sales",
      "Sales History": "sales",
      "Customer Credit": "sales",
      "Daily Closing": "daily_closings",
    },
  },
  {
    name: "Hotel",
    pages: {
      "Room Dashboard": "rooms",
      "Room Management": "rooms",
      Reservations: "reservations",
      "Booking Calendar": "reservations",
      "Check-in": "reservations",
      "Check-out": "reservations",
      "Guest Directory": "guests",
      Housekeeping: "housekeeping_tasks",
    },
  },
  {
    name: "Expenses",
    pages: {
      "Expense Overview": "expenses",
      "Add Expense": "expenses",
      "All Expenses": "expenses",
      "Expense Categories": "expense_categories",
      "Recurring Expenses": "recurring_expenses",
    },
  },
  {
    name: "Employees",
    pages: {
      "Employee Directory": "employees",
      "Add Employee": "employees",
      Attendance: "attendance",
      "Leave Management": "leave_requests",
      "Salary Advances": "salary_advances",
      Payroll: "payroll",
      "Salary Payments": "salary_payments",
      "Salary Slips": "payroll",
    },
  },
  {
    name: "Inventory",
    pages: {
      "Stock Overview": "products",
      Products: "products",
      Purchases: "purchases",
      Suppliers: "suppliers",
      "Stock Consumption": "stock_movements",
      Wastage: "stock_movements",
      "Low Stock Alerts": "products",
      "Expiry Tracking": "purchase_items",
    },
  },
  {
    name: "Finance",
    pages: {
      Cashbook: "journal_lines",
      "Bank Accounts": "accounts",
      Transactions: "journal_entries",
      "Customer Outstanding": "sales",
      "Vendor Outstanding": "expenses",
      "Partner Accounts": "partners",
      Investments: "partner_transactions",
      Withdrawals: "partner_transactions",
      "Profit and Loss": "journal_lines",
    },
  },
  {
    name: "Reports",
    pages: {
      "Sales Reports": "sales",
      "Room Reports": "reservations",
      "Expense Reports": "expenses",
      "Employee Reports": "attendance",
      "Payroll Reports": "payroll",
      "Inventory Reports": "products",
      "Financial Reports": "journal_lines",
    },
  },
  {
    name: "Administration",
    pages: {
      Notifications: "notifications",
      "Activity Logs": "audit_logs",
      "User Management": "users",
      "Roles and Permissions": "rights",
      "Business Settings": "business_settings",
      "Application Settings": "preferences",
    },
  },
]
export const roles = [
  "Super Admin",
  "Owner",
  "Partner",
  "Manager",
  "Accountant",
  "Receptionist",
  "Cashier",
  "Employee",
]
export const sections: Record<string, string> = {
  restaurant: "sales customers sale_items refunds daily_closings",
  hotel: "rooms room_types guests reservations room_charges housekeeping_tasks",
  expenses: "expenses expense_categories recurring_expenses",
  inventory: "products product_categories stock_movements purchases purchase_items",
  finance: "partners accounts journal_entries journal_lines partner_transactions",
  private:
    "employees departments attendance leave_requests shifts salary_advances payroll payroll_items salary_payments employee_documents",
}
export function readable(t: string, p: string[]) {
  if (t === "notifications") return true
  if (t === "housekeeping_tasks" || t === "rooms")
    return p.includes("housekeeping") || p.includes("hotel")
  if (t === "suppliers") return p.includes("inventory") || p.includes("expenses")
  if (t === "audit_logs") return p.includes("manage")
  if (t === "business_settings") return true
  return Object.entries(sections).some(
    ([key, tables]) => p.includes(key) && tables.split(" ").includes(t),
  )
}
export const fields: Partial<Record<Table, string>> & Record<string, string | undefined> = {
  business_settings: "name timezone closing prefix gst policy",
  customers: "name mobile email?",
  sales: "day channel customer? booking? name? subtotal discount tax? paid method split second notes?",
  daily_closings: "day total notes?",
  rooms: "name room_type capacity rate bed amenities? status",
  room_types: "name",
  guests: "name mobile email? address?",
  reservations:
    "room guest arrival departure adults children rate? bed extra paid deposit method notes?",
  room_charges: "booking name total",
  housekeeping_tasks: "room assignee status notes?",
  expense_categories: "name",
  expenses: "day name category supplier? total paid method account? notes?",
  recurring_expenses: "day name category supplier? total frequency notes?",
  employees:
    "code name mobile email? dob? address? emergency? department designation joined leaving? employment salary wage overtime_rate bank? shift? status notes?",
  departments: "name",
  shifts: "name start_time end_time weekly_off",
  attendance: "day employee status start_time? end_time? overtime notes?",
  leave_requests: "employee day until category notes?",
  salary_advances: "employee day total method notes?",
  payroll: "employee period bonus incentives allowances deductions recovery notes?",
  products: "name category? unit minimum qty cost location",
  product_categories: "name",
  purchases: "day name supplier product qty cost expiry? location paid method notes?",
  suppliers: "name mobile email? address?",
  stock_movements: "day product status qty location destination? purchase? method notes?",
  partners: "name share",
  partner_transactions: "day partner kind total method notes?",
  accounts: "name kind total",
  journal_entries: "day name debit credit total notes?",
  payment: "day total method account? notes?",
  refund: "day total method notes?",
  lock: "day",
  users: "email role",
  profile: "name",
  new_business: "name branch",
  branch: "name",
  onboard: "name branch",
  userRole: "role",
}
export const methods = ["Cash", "UPI", "Credit card", "Debit card", "Bank transfer", "Online payment"]
export const enums: Record<string, string[]> = {
  role: roles,
  method: methods,
  second: methods,
  channel: ["Dine-in", "Takeaway", "Delivery", "Swiggy", "Zomato", "Room account", "Consolidated"],
  "rooms.status": ["Available", "Cleaning", "Maintenance", "Out of service", "Inactive"],
  "employees.status": ["Active", "Inactive"],
  "housekeeping_tasks.status": ["Cleaning", "Maintenance", "Available", "Out of service"],
  "attendance.status": [
    "Present",
    "Absent",
    "Half day",
    "Paid leave",
    "Unpaid leave",
    "Weekly off",
    "Holiday",
  ],
  "stock_movements.status": [
    "Consumption",
    "Wastage",
    "Adjustment in",
    "Adjustment out",
    "Transfer",
    "Purchase return",
  ],
  "leave_requests.category": ["Paid leave", "Unpaid leave"],
  frequency: ["Monthly", "Weekly", "Daily"],
  employment: ["Monthly", "Daily wage"],
  unit: ["Kilogram", "Gram", "Litre", "Millilitre", "Piece", "Packet", "Box", "Bottle", "Dozen"],
  "accounts.kind": ["Bank", "UPI", "Cash"],
  "partner_transactions.kind": ["Investment", "Withdrawal"],
  policy: ["Calendar days", "Recorded days", "Fixed 30 days"],
  weekly_off: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
}
export const links: Row = {
  customer: "customers",
  booking: "reservations",
  room: "rooms",
  room_type: "room_types",
  guest: "guests",
  employee: "employees",
  department: "departments",
  supplier: "suppliers",
  product: "products",
  purchase: "purchases",
  partner: "partners",
  shift: "shifts",
  debit: "accounts",
  credit: "accounts",
  account: "accounts",
  category: "expense_categories",
}
export const relation = (t: string, k: string) =>
  k === "category" && ["room_charges", "leave_requests"].includes(t)
    ? ""
    : k === "category" && t === "products"
      ? "product_categories"
      : links[k]
export const choices = (t: string, k: string) => enums[t + "." + k] || enums[k]
export const money =
  "total paid salary wage overtime_rate rate bed extra cost deposit bonus incentives allowances deductions recovery earned gross expected tax discount subtotal split debit credit price".split(
    " ",
  )
export const numeric = "gst share qty minimum overtime".split(" ")
export const dates = "day joined leaving arrival departure dob until expiry".split(" ")
export function typeOf(t: string, k: string) {
  if (choices(t, k)) return "select"
  if (relation(t, k)) return "link"
  if (dates.includes(k)) return "date"
  if (["closing", "start_time", "end_time"].includes(k)) return "time"
  if (k === "period") return "month"
  if (k === "email") return "email"
  if (["adults", "children", "capacity"].includes(k)) return "int"
  if (money.includes(k) || numeric.includes(k)) return "number"
  return "text"
}
export const label = (k: string) =>
  (
    ({
      gst: "GST (%)",
      qty: "Quantity",
      total: "Amount",
      paid: "Paid now",
      bed: "Extra bed charge",
      extra: "Additional charges",
      split: "Second payment",
      second: "Second method",
      subtotal: "Sale amount",
      dob: "Date of birth",
      share: "Profit share (%)",
      period: "Payroll month",
      bank: "Bank details",
      prefix: "Invoice prefix",
      policy: "Salary policy",
      closing: "Day closing time",
      name: "Name",
      overtime: "Overtime hours",
      recovery: "Advance recovery",
    }) as Row
  )[k] || k.replaceAll("_", " ").replace(/^./, (a) => a.toUpperCase())
export type Data = Record<string, Row[]>
export function inr(v: string | bigint | number) {
  const n = BigInt(v || 0),
    x = n < 0n ? -n : n
  return (
    (n < 0n ? "−" : "") +
    "₹" +
    (x / 100n).toLocaleString("en-IN") +
    (x % 100n ? "." + String(x % 100n).padStart(2, "0") : "")
  )
}
export function decimal(v: string) {
  const x = BigInt(v || 0),
    n = x < 0n ? -x : x
  return (x < 0n ? "-" : "") + String(n / 100n) + "." + String(n % 100n).padStart(2, "0")
}
export function today(timezone = "Asia/Kolkata", closing = "00:00") {
  const date = new Intl.DateTimeFormat("sv-SE", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date())
  return date.slice(-5) < closing
    ? new Date(Date.parse(date.slice(0, 10)) - 86400000).toISOString().slice(0, 10)
    : date.slice(0, 10)
}
