import { notifyChange } from "../../../lib/live"
import { z } from "zod"
import { admin, identity, json, failure } from "../../../lib/auth"
import { transaction, local, query } from "../../../lib/database"
import { scope, ensure, allow } from "../../../lib/store"
import { readable } from "../../../lib/spec"
import { prepareDocument, maxFile } from "../../../lib/documents"

export async function POST(req: Request) {
  try {
    const user = await identity(req)
    ensure(!local, "Connect Supabase Storage to use documents")
    ensure(
      Number(req.headers.get("content-length") || 0) <= maxFile + 65536,
      "Choose a file up to 3 MB",
      413,
    )
    const f = await req.formData()
    const branch = z.uuid().parse(f.get("branch")),
      id = z.uuid().parse(f.get("id"))
    const storage = admin().storage.from("documents")
    if (f.get("open")) {
      const db = await scope(query, user, branch)
      const r = await db.get("attachments", id)
      ensure(
        readable(r.resource, db.m.permissions) &&
          r.path.startsWith([db.m.business, branch, r.resource, r.ref, ""].join("/")),
        "Permission denied",
        403,
      )
      const preview = f.get("open") === "preview"
      ensure(
        !preview || (r.resource === "employees" && r.status === "Profile photo"),
        "Preview unavailable",
        403,
      )
      const { data } = await storage.createSignedUrl(r.path, 60, { download: !preview })
      ensure(data, "Document unavailable")
      return json({ url: data.signedUrl })
    }
    const t = z.enum(["expenses", "purchases", "guests", "employees"]).parse(f.get("table"))
    const photo = f.get("photo") === "yes"
    ensure(!photo || t === "employees", "Only employee profiles support photos")
    const db = await scope(query, user, branch)
    allow(db.m, "create")
    ensure(readable(t, db.m.permissions), "Permission denied", 403)
    await db.get(t, id)
    const file = f.get("file")
    ensure(file instanceof File, "Choose a file")
    const bytes = await prepareDocument(file, photo)
    const path = [db.m.business, branch, t, id, crypto.randomUUID()].join("/")
    const name =
      file.name
        .replace(/[\x00-\x1f\\/]/g, "_")
        .trim()
        .slice(0, 120) || "Document"
    ensure(!(await storage.upload(path, bytes, { contentType: file.type })).error, "Upload failed")
    try {
      await transaction(async (q) => {
        const locked = await scope(q, user, branch, true)
        allow(locked.m, "create")
        ensure(
          locked.m.business === db.m.business && readable(t, locked.m.permissions),
          "Permission denied",
          403,
        )
        await locked.get(t, id)
        const status = photo
          ? "Profile photo"
          : t === "guests"
            ? "Identification"
            : t === "expenses"
              ? "Receipt"
              : t === "purchases"
                ? "Invoice"
                : "Document"
        if (photo)
          await q(
            "update attachments set status='Former photo',updated_at=now() where business_id=$1::uuid and branch_id=$2::uuid and ref=$3::uuid and resource='employees' and status='Profile photo' returning id",
            [db.m.business, branch, id],
          )
        await locked.add("attachments", { path, name, resource: t, ref: id, status })
        if (t === "employees" && !photo)
          await locked.add("employee_documents", { employee: id, path, name })
        await locked.log(crypto.randomUUID(), "Uploaded " + status.toLowerCase(), id)
      })
      notifyChange(branch)
      return json({})
    } catch (error) {
      // Never remove an object after an ambiguous commit unless its metadata is absent.
      const saved = await db.list("attachments", "path=$3", [path])
      if (!saved.length && (await storage.remove([path])).error)
        console.error("Unlinked upload needs cleanup")
      throw error
    }
  } catch (e) {
    return failure(e)
  }
}
