import { toast } from "sonner"
export async function download(
  branch: string,
  title: string,
  headers: string[],
  rows: string[][],
  kind: string,
) {
  try {
    const res = await fetch("/api/export", {
      method: "POST",
      body: JSON.stringify({ branch, title, headers, rows, kind }),
    })
    if (!res.ok) throw Error("Export failed. Check permissions or reduce the date range.")
    const url = URL.createObjectURL(await res.blob())
    const link = document.createElement("a")
    link.href = url
    link.download = title + "." + kind
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  } catch (e) {
    toast.error((e as Error).message)
  }
}
