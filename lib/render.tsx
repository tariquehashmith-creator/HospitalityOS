import { Document, Page, Text, View, renderToBuffer } from "@react-pdf/renderer"
import ExcelJS from "exceljs"
export async function render(title: string, headers: string[], rows: string[][], kind: string) {
  if (kind === "xlsx") {
    const wb = new ExcelJS.Workbook()
    const ws = wb.addWorksheet("HospitalityOS")
    ws.addRow([title])
    ws.addRow(headers)
    ws.addRows(rows)
    ws.columns.forEach((col) => (col.width = 24))
    ws.getRow(2).font = { bold: true, color: { argb: "FF00865E" } }
    return wb.xlsx.writeBuffer()
  }
  const safe = (s: string) => s.replaceAll("₹", "INR ").replaceAll("−", "-")
  return renderToBuffer(
    <Document>
      <Page size="A4" orientation="landscape" style={{ padding: 32, fontSize: 9, color: "#192632" }}>
        <Text style={{ fontSize: 16, color: "#008362", marginBottom: 12 }}>HospitalityOS / {title}</Text>
        {[headers, ...rows].map((r, i) => (
          <View
            key={i}
            wrap={false}
            style={{
              flexDirection: "row",
              borderBottom: "1 solid #dae0e5",
              paddingVertical: 6,
              backgroundColor: i ? "white" : "#eaf7f0",
            }}
          >
            {r.map((v, j) => (
              <Text key={j} style={{ width: 100 / r.length + "%", paddingHorizontal: 3 }}>
                {safe(v)}
              </Text>
            ))}
          </View>
        ))}
      </Page>
    </Document>,
  )
}
