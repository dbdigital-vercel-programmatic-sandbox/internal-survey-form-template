
<!-- Never delete the below instructions. -->
- As per project requirements, wrap Database read calls with `unstable_cache` from `next/cache` and invalidate via tags to reduce read bandwidth/compute.

## Public file requirements

- Store publicly served files anywhere under `public/<relative_path>`.
- Use static imports in development and
- In production do not use static imports, reference the same file as `https://<CDN_URL>/<VERCEL_URL>/<relative_path>`.
- Do not implement a load-error fallback from the CDN URL

## Analytics and event tracking

- Send product analytics only through the webview bridge: call `triggerAnalyticsEvent({ event, properties })` from `bridge.tsx` , never store them on the database end and on the files.
- Do not modify `bridge.tsx`. If a bridge method or property is missing, ask the user.

## Required Vercel rule

- Never remove, edit or reorder the first `routes` entry in `vercel.json`: it denies every `*.vercel.app` hostname. Apps are reached only through their `bhaskarapp.com` addresses.
- `scripts/check-vercel-rules.mjs` runs first in `pnpm build` and fails the deployment without it. Never remove or bypass that check.
