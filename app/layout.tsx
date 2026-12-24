import { GeistSans } from "geist/font/sans"
import "./globals.css"
export const metadata = { title: "HospitalityOS", description: "Restaurant and hotel operations" }
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body className={GeistSans.className}>{children}</body>
    </html>
  )
}
