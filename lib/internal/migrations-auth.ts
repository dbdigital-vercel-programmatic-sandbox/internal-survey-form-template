import { createHash, timingSafeEqual } from "crypto"
import { NextResponse } from "next/server"

import { getSession } from "@/lib/internal/auth-session"

const PASSWORD_HEADER = "x-migrations-password"

function samePassword(provided: string, expected: string) {
  // Hashing both sides makes the buffers the same length for timingSafeEqual.
  const left = createHash("sha256").update(provided).digest()
  const right = createHash("sha256").update(expected).digest()
  return timingSafeEqual(left, right)
}

/**
 * Migrations are locked unless MIGRATIONS_PASSWORD is set for the project.
 * A missing variable never breaks the build or the deployment: it only makes
 * migration requests fail with 503.
 */
export async function authorizeMigrationRequest(request: Request) {
  const expected = process.env.MIGRATIONS_PASSWORD

  if (!expected) {
    return NextResponse.json(
      {
        error:
          "Migrations are disabled. Set MIGRATIONS_PASSWORD in this branch's environment variables to enable them.",
      },
      { status: 503 }
    )
  }

  const session = await getSession()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
  }

  const provided = request.headers.get(PASSWORD_HEADER)

  if (!provided || !samePassword(provided, expected)) {
    return NextResponse.json(
      { error: "Invalid migrations password." },
      { status: 401 }
    )
  }

  return null
}
