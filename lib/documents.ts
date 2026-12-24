import sharp from "sharp"
import { ensure, Problem } from "./store"

export const maxFile = 3 * 1024 * 1024
export async function prepareDocument(file: File, photo: boolean) {
  ensure(file.size > 0 && file.size <= maxFile, "Choose a non-empty file up to 3 MB")
  const bytes = Buffer.from(await file.arrayBuffer())
  if (file.type === "application/pdf" && !photo) {
    ensure(
      /^%PDF-\d\.\d/.test(bytes.subarray(0, 12).toString("latin1")) &&
        /%%EOF\s*$/.test(bytes.subarray(-1024).toString("latin1")),
      "Check the PDF file",
    )
    return bytes
  }
  const png = file.type === "image/png" && bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
  const jpeg = file.type === "image/jpeg" && bytes.subarray(0, 3).toString("hex") === "ffd8ff"
  ensure(png || jpeg, photo ? "Choose a PNG or JPEG photograph" : "Choose a PDF, PNG or JPEG")
  try {
    // Decode before storage and omit embedded camera metadata, including location.
    let image = sharp(bytes, { limitInputPixels: 24000000, failOn: "warning" }).rotate()
    if (photo) image = image.resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: true })
    const output = await (jpeg ? image.jpeg({ quality: 92 }) : image.png()).toBuffer()
    ensure(output.length <= maxFile, "The processed image exceeds 3 MB")
    return output
  } catch (e) {
    if (e instanceof Problem) throw e
    throw new Problem("Choose a readable image up to 24 megapixels")
  }
}
