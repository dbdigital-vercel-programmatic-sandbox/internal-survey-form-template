// Fails the build when vercel.json no longer blocks *.vercel.app hostnames.
import { readFileSync } from "node:fs"
import { isDeepStrictEqual } from "node:util"

const required = {
  src: "/(.*)",
  has: [{ type: "host", value: ".*\\.vercel\\.app" }],
  mitigate: { action: "deny" },
}

let routes
try {
  routes = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8")).routes
} catch (error) {
  console.error(`Cannot read vercel.json: ${error.message}`)
}

// It must be the first route, so no earlier route can answer before it.
if (!isDeepStrictEqual(routes?.[0], required)) {
  console.error(
    `Build blocked: the first entry of "routes" in vercel.json must be the rule that denies *.vercel.app:\n${JSON.stringify(required, null, 2)}`
  )
  process.exit(1)
}
