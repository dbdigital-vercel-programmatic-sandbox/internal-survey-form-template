const AUTH_BACKEND_URLS = {
  production: "https://prod.bhaskarapi.com",
  staging: "https://staging.bhaskarapi.com",
} as const

export type AuthEnv = keyof typeof AUTH_BACKEND_URLS

/**
 * Which backend checks the app auth token (the `at` header).
 *
 * - `AUTH_ENV=staging` or `AUTH_ENV=production` picks the backend explicitly.
 * - Unset, a Vercel production deployment uses production and previews /
 *   development use staging.
 * - `WEB_BACKEND_URL`, when set, overrides both with an explicit base URL.
 */
export function getAuthEnv(): AuthEnv {
  const configured = process.env.AUTH_ENV?.trim().toLowerCase()

  if (configured === "staging" || configured === "production") {
    return configured
  }

  if (configured) {
    console.warn(
      `Ignoring unknown AUTH_ENV "${configured}"; expected "staging" or "production".`
    )
  }

  return process.env.VERCEL_ENV === "production" ? "production" : "staging"
}

export function getAuthBackendUrl() {
  const explicit = process.env.WEB_BACKEND_URL?.trim()

  if (explicit) {
    return explicit.replace(/\/+$/, "")
  }

  return AUTH_BACKEND_URLS[getAuthEnv()]
}

export function getAuthDecodeUrl() {
  return `${getAuthBackendUrl()}/api/1.0/web-backend/auth/decode`
}
