import { ensure, type Row } from "./store"
import { n, sum, type Ledger } from "./finance"
export async function stock(l: Ledger, t: "products" | "purchases" | "stock_movements", d: Row) {
  const db = l.db,
    qty = n(d.qty)
  const product =
    t === "products"
      ? await db.add(t, {
          name: d.name,
          category: d.category,
          cost: d.cost,
          minimum: d.minimum,
          unit: d.unit,
        })
      : await db.get("products", d.product)
  const moves = await db.list("stock_movements", "product=$3::uuid", [product.id])
  const current = sum(moves, "qty"),
    onHand = sum(
      moves.filter((r) => r.location === d.location),
      "qty",
    )
  const kind = t === "products" ? "Opening" : t === "purchases" ? "Purchase" : d.status
  const incoming = ["Opening", "Purchase", "Adjustment in"].includes(kind)
  ensure(qty > 0n || kind === "Opening", "Enter a positive quantity")
  ensure(incoming || qty <= onHand, "Insufficient stock at this location")
  const value =
    incoming && kind !== "Adjustment in"
      ? (qty * n(d.cost) + 50n) / 100n
      : current
        ? (sum(moves) * qty + current / 2n) / current
        : (qty * n(product.cost) + 50n) / 100n
  let ref = product.id,
    result = product
  if (t === "purchases") {
    result = await db.add(t, {
      name: d.name,
      supplier: d.supplier,
      day: d.day,
      total: String(value),
      notes: d.notes,
      status: "Posted",
    })
    ref = result.id
    await db.add("purchase_items", {
      name: product.name,
      purchase: ref,
      product: product.id,
      qty: d.qty,
      cost: d.cost,
      expiry: d.expiry,
      total: String(value),
      day: d.day,
    })
  }
  const common = {
    product: product.id,
    name: product.name,
    day: l.day,
    status: kind,
    notes: d.notes,
    expiry: d.expiry,
    location: d.location,
    purchase: t === "purchases" ? ref : kind === "Purchase return" ? d.purchase : "",
  }
  const movement = await db.add("stock_movements", {
    ...common,
    qty: String(incoming ? qty : -qty),
    total: String(incoming ? value : -value),
  })
  if (t === "stock_movements") {
    ref = movement.id
    result = movement
  }
  if (kind === "Purchase return") {
    ensure(d.purchase, "Select the original supplier invoice")
    const invoice = await db.get("purchases", d.purchase)
    const item = (
      await db.list("purchase_items", "purchase=$3::uuid and product=$4::uuid", [invoice.id, product.id])
    )[0]
    const prior = moves.filter((m) => m.purchase === invoice.id && m.status === "Purchase return")
    ensure(item && n(item.qty) + sum(prior, "qty") >= qty, "Return exceeds invoice quantity")
    const original = n(item.qty),
      returnedBefore = -sum(prior, "qty")
    const refund =
      (n(item.total) * (returnedBefore + qty) + original / 2n) / original -
      (n(item.total) * returnedBefore + original / 2n) / original
    const owed = n(invoice.total) - n(invoice.paid)
    const credit = owed < refund ? owed : refund,
      received = refund - credit

    await db.update("purchases", invoice.id, {
      total: String(n(invoice.total) - refund),
      paid: String(n(invoice.paid) - received),
    })
    await l.post(movement.id, "Purchase return · " + invoice.name, [
      ["Inventory", -value],
      ["Vendor dues", credit],
      [d.method, received],
      ["Stock used", value - refund],
    ])
    return movement
  }
  if (kind === "Transfer") {
    ensure(d.destination && d.destination !== d.location, "Choose a different destination")
    await db.add("stock_movements", {
      ...common,
      location: d.destination,
      qty: d.qty,
      total: String(value),
    })
  } else {
    const contra =
      kind === "Opening"
        ? "Opening equity"
        : kind === "Purchase"
          ? "Vendor dues"
          : kind === "Wastage"
            ? "Wastage"
            : "Stock used"
    await l.post(ref, kind + " · " + product.name, [
      ["Inventory", incoming ? value : -value],
      [contra, incoming ? -value : value],
    ])
  }
  if (current + (incoming ? qty : -qty) <= n(product.minimum) && kind !== "Transfer")
    await db.add("notifications", { ref: product.id, name: "Low stock · " + product.name, day: l.day })
  return t === "purchases" ? l.pay(t, result, n(d.paid), d.method) : result
}
