import type { NextConfig } from "next"
const config: NextConfig = {
  devIndicators: false,
  serverExternalPackages: [
    "@electric-sql/pglite",
    "@prisma/adapter-pg",
    "pg",
    "exceljs",
    "@react-pdf/renderer",
  ],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
          },
        ],
      },
    ]
  },
}
export default config
