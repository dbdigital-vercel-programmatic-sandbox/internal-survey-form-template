
<!-- Never delete the below instructions. -->
- As per project requirements, wrap Database read calls with `unstable_cache` from `next/cache` and invalidate via tags to reduce read bandwidth/compute.

## Public file requirements

- Store publicly served files anywhere under `public/<relative_path>`.
- Use static imports in development and
- In production do not use static imports, reference the same file as `https://<CDN_URL>/<VERCEL_URL>/<relative_path>`.
- Do not implement a load-error fallback from the CDN URL

## Analytics and event tracking

- Send product analytics only through the webview bridge: call `triggerAnalyticsEvent({ event, properties })` from `bridge.tsx` , never store them on the database end and on the files.
- Bridge methods live in `lib/internal/bridge.tsx` (exported through `bridge.ts`). Call them from `useWebviewContext()`, never from raw `window.AndroidInterface` / `webkit.messageHandlers` in a component. If a native method is missing, add it there following the existing typed-method + docblock convention, and guard optional methods with `methodExists(["methodName"]).or`.

## Channel (brand) configuration

- A deployment serves exactly one channel, set by `NEXT_PUBLIC_BHASKAR_BRAND` (see `lib/brand.ts`). Never hardcode a channel name, logo path, `<html lang>` or accent colour in a screen.
- Use `BrandLogo` / `RoundedBrandLogo` from `@/components/brand/brand-logo` for channel branding. Assets live in `public/brands/<brand>/` and are copied from `bhaskar-frontend`; do not add new logo markup to screens.
- The channel font comes from `lib/fonts.ts` and is applied on `<html>` by `app/layout.tsx`. Use the default `font-sans`; do not set arbitrary families such as `font-[Noto_Sans_Devanagari_UI]`.

## Theming

- Style with the Bhaskar design tokens in `app/globals.css` (`bg-surface`, `text-ink`, `text-ink-muted`, `bg-brand-accent`, `border-hairline`, `pt-navbar`, …) plus their `dark:` variants. Every token has a light and a dark value; never hardcode hex colours in a component.
- Dark mode is class based (`next-themes`, `attribute="class"`, `enableSystem`). Use `dark:` utilities rather than `@media (prefers-color-scheme: dark)`.
