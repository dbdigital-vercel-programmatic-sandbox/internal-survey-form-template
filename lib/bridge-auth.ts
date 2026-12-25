import { NextResponse } from "next/server"

/**
 * Shape of the app access token payload issued to the native bridge.
 * Matches `IClientUser` in games-interactive's user-auth helper.
 */
export type BridgeAuthUser = {
  uid: string
  msisdn?: string
  cid?: string
  dt?: string
  iat?: number
  exp?: number
  nbf?: number
  [key: string]: unknown
}

const STAGING_TOKEN_VALIDATION_URL =
  "https://web-staging-bhaskar.bhaskarapi.com/games/webview/token/validate"
const PRODUCTION_TOKEN_VALIDATION_URL =
  "https://www.bhaskar.com/games/webview/token/validate"
const VALIDATION_TIMEOUT_MS = 5000
const MAX_TOKEN_LENGTH = 8192

// Local `next dev` / `vercel dev` runs with NODE_ENV=development. Bridge auth
// checks are skipped there; preview and production still validate tokens.
function isDevelopmentEnvironment() {
  return process.env.NODE_ENV === "development"
}

function isProductionDeployment() {
  // Vercel sets VERCEL_ENV to "production", "preview", or "development".
  // Preview/staging deployments validate against staging; local dev uses the
  // development bypass below, and non-Vercel builds fall back to NODE_ENV.
  if (process.env.VERCEL_ENV) {
    return process.env.VERCEL_ENV === "production"
  }
  return process.env.NODE_ENV === "production"
}

function getTokenValidationUrl() {
  return isProductionDeployment()
    ? PRODUCTION_TOKEN_VALIDATION_URL
    : STAGING_TOKEN_VALIDATION_URL
}

function parseValidationResponse(payload: unknown): BridgeAuthUser | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return null
  }

  const result = payload as { valid?: unknown; user?: unknown }
  if (
    result.valid !== true ||
    !result.user ||
    typeof result.user !== "object" ||
    Array.isArray(result.user)
  ) {
    return null
  }

  const user = result.user as BridgeAuthUser
  if (typeof user.uid !== "string" || !user.uid.trim()) {
    return null
  }
  return user
}

async function validateWithGamesInteractive(
  token: string
): Promise<BridgeAuthUser | null> {
  try {
    const response = await fetch(getTokenValidationUrl(), {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        at: token,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ token }),
      cache: "no-store",
      signal: AbortSignal.timeout(VALIDATION_TIMEOUT_MS),
    })

    if (
      response.status === 400 ||
      response.status === 401 ||
      response.status === 403
    ) {
      return null
    }

    if (!response.ok) {
      console.error(
        "[bridge-auth]",
        JSON.stringify({
          event: "validation_request_failed",
          status: response.status,
        })
      )
      return null
    }

    return parseValidationResponse(await response.json())
  } catch (error) {
    console.error(
      "[bridge-auth]",
      JSON.stringify({
        event: "validation_request_error",
        error:
          error instanceof Error
            ? { name: error.name, message: error.message }
            : String(error),
      })
    )
    return null
  }
}

export function extractBridgeAuthToken(request: Request): string | null {
  const rawHeader =
    request.headers.get("at")?.trim() ||
    request.headers.get("authorization")?.trim() ||
    null
  if (!rawHeader) return null

  const bearerMatch = /^bearer\s+(.+)$/i.exec(rawHeader)
  const token = bearerMatch ? bearerMatch[1].trim() : rawHeader
  return token || null
}

/**
 * Validates the encrypted app access token returned by the bridge
 * (`getAppUserData().auth_token`) through games-interactive's token
 * validation API, which runs `verifyClientATServerAction` server-side.
 */
export async function verifyBridgeAuthToken(
  token: string | null
): Promise<BridgeAuthUser | null> {
  if (isDevelopmentEnvironment()) {
    return {
      uid: "123",
      msisdn: "1234",
      cid: "521",
      dt: "123",
      iat: 123,
    }
  }

  if (!token || token.length > MAX_TOKEN_LENGTH) return null

  return validateWithGamesInteractive(token)
}

export type BridgeAuthCheck =
  | { ok: true; user: BridgeAuthUser }
  | { ok: false; response: NextResponse }

/**
 * Use this at the top of every webview-facing API route before any database
 * read or write. Returns the validated bridge user or the 401 response to send.
 */
export async function requireBridgeAuth(
  request: Request
): Promise<BridgeAuthCheck> {
  const user = await verifyBridgeAuthToken(extractBridgeAuthToken(request))
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized." }, { status: 401 }),
    }
  }
  return { ok: true, user }
}
