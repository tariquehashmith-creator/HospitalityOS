import { readFileSync } from "node:fs"
// Only the in-memory development and test databases use this SQL loader.
export function migrations() {
  return ["202612220001_initial", "202612230001_integrity"]
    .map((folder) => readFileSync("prisma/migrations/" + folder + "/migration.sql", "utf8"))
    .join("\n")
}
