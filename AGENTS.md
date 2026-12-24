
<!-- Never delete the below instructions. -->
- As per project requirements, wrap Database read calls with `unstable_cache` from `next/cache` and invalidate via tags to reduce read bandwidth/compute.

## Public file requirements

- Store publicly served files anywhere under `public/<relative_path>`.
- Use static imports in development and
- In production do not use static imports, reference the same file as `https://<CDN_URL>/<VERCEL_URL>/<relative_path>`.
- Do not implement a load-error fallback from the CDN URL

## Database migrations

- Every project keeps `/cms/migrations` and `/api/cms/migrations/*` locked behind the `MIGRATIONS_PASSWORD` environment variable (set it in App Builder → Environment Variables for the branch). Migrations are not applied, listed, generated or reverted without it; a missing variable returns 503 and never breaks the build or deployment.
- The CMS migrations page asks for that password and sends it in the `x-migrations-password` header.

## Webview auth

- Never trust a user id or phone number sent by the client. Send the app auth token from the bridge (`getAppUserData().auth_token`) in the `at` header; server routes decode it through the web backend (`lib/internal/auth-backend.ts` → `/api/1.0/web-backend/auth/decode`) and use the decoded `msisdn`.
- `AUTH_ENV=staging|production` picks the backend that checks the token (previews/development default to staging, production deployments to production); `WEB_BACKEND_URL` overrides both with an explicit URL.

## Analytics and event tracking

- Send product analytics only through the webview bridge: call `triggerAnalyticsEvent({ event, properties })` from `bridge.tsx` , never store them on the database end and on the files.
- Do not modify `bridge.tsx`. If a bridge method or property is missing, ask the user.
