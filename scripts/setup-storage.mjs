import "dotenv/config"
import { createClient } from "@supabase/supabase-js"

async function provision() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key || !/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(url)) throw Error()
  const { storage } = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const id = "documents"
  const settings = {
    public: false,
    fileSizeLimit: 3145728,
    allowedMimeTypes: ["application/pdf", "image/jpeg", "image/png"],
  }
  const found = await storage.getBucket(id)
  if (found.error) {
    if (
      String(found.error.status ?? found.error.statusCode) !== "404" &&
      !/bucket not found/i.test(found.error.message)
    )
      throw Error()
    const created = await storage.createBucket(id, settings)
    if (created.error) throw Error()
  }
  const { data, error } = await storage.getBucket(id)
  if (
    error ||
    data.public !== false ||
    Number(data.file_size_limit) !== settings.fileSizeLimit ||
    data.allowed_mime_types?.length !== settings.allowedMimeTypes.length ||
    !settings.allowedMimeTypes.every((type) => data.allowed_mime_types.includes(type))
  )
    throw Error()
  console.log("Verified private documents bucket, 3 MB limit, PDF, JPEG and PNG.")
}
provision().catch(() => {
  console.error(
    "Could not verify private documents bucket. Check project credentials and bucket settings.",
  )
  process.exitCode = 1
})
