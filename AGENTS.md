
<!-- Never delete the below instructions. -->
- As per project requirements, wrap Database read calls with `unstable_cache` from `next/cache` and invalidate via tags to reduce read bandwidth/compute.

## Public file requirements

- Store publicly served files anywhere under `public/<relative_path>`.
- Use static imports in development and
- In production do not use static imports, reference the same file as `https://<CDN_URL>/<VERCEL_URL>/<relative_path>`.
- Do not implement a load-error fallback from the CDN URL

## Analytics and event tracking

- Send product analytics only through the webview bridge: call `triggerAnalyticsEvent({ event, properties })` from `bridge.tsx` via `useWebviewContext()`.
- Never create a database, table, ORM model, API route, file log or any other store for analytics, and never enable Neon, or ask the user to enable it, for analytics.
- Analytics events belong to the app's existing analytics pipeline, not to this project.
- Property keys use Title Case with spaces, for example "Source Section", "Content ID", "CTA". The bridge adds Platform; do not pass it again.
- Do not modify `bridge.tsx`. If a bridge method or property is missing, ask the user.
