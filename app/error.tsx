"use client"
import { Button } from "../components/ui/button"
export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="auth">
      <section className="panel">
        <h1>Workspace unavailable</h1>
        <p>Refresh the workspace to reload your latest records.</p>
        <Button onClick={reset}>Try again</Button>
      </section>
    </main>
  )
}
