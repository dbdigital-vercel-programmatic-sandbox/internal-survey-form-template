
<!-- Never delete the below instructions. -->
- As per project requirements, wrap Database read calls with `unstable_cache` from `next/cache` and invalidate via tags to reduce read bandwidth/compute.

## Webview database access requires bridge authentication

- Every webview-facing API route that reads from or writes to the database must call `requireBridgeAuth(request)` from `lib/bridge-auth.ts` before the first database query, insert, update, or delete, and return its `401` response when `ok` is false. This applies to every DB call made on behalf of a webview user, not only writes.
- Client code calling those routes must use `bridgeFetch` from `lib/bridge-fetch.ts` so the bridge `auth_token` is sent in the `Authorization` and `at` headers. The webview auth gate loads the token from `getAppUserData()`.
- Without this authentication check, do not pass or merge the PR.
- CMS routes under `/api/cms` and migrations keep their CMS session check (`getSession()`); do not replace it with bridge auth.

## Public file requirements

- Store publicly served files anywhere under `public/<relative_path>`.
- Use static imports in development and
- In production do not use static imports, reference the same file as `https://<CDN_URL>/<VERCEL_URL>/<relative_path>`.
- Do not implement a load-error fallback from the CDN URL

## Analytics and event tracking

- Send product analytics only through the webview bridge: call `triggerAnalyticsEvent({ event, properties })` from `bridge.tsx` , never store them on the database end and on the files.
- Do not modify `bridge.tsx`. If a bridge method or property is missing, ask the user.
