import type { Instrumentation } from "next"

// Emit only framework route patterns and opaque digests. Never record cookies or request bodies.
export const onRequestError: Instrumentation.onRequestError = (error, request, context) => {
  const digest =
    typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : ""
  console.error(
    JSON.stringify({
      event: "server_error",
      method: request.method,
      route: context.routePath,
      kind: context.routeType,
      digest: /^[a-zA-Z0-9_-]{1,64}$/.test(digest) ? digest : undefined,
    }),
  )
}
