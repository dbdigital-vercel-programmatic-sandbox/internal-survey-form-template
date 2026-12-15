# Next.js template

This is a Next.js template with shadcn/ui.

## Adding components

To add components to your app, run the following command:

```bash
npx shadcn@latest add button
```

This will place the ui components in the `components` directory.

## Using components

To use the components in your app, import them as follows:

```tsx
import { Button } from "@/components/ui/button"
```

## Survey webview

- `/webview` now shows a survey-closed blocker screen.
- The previous form is archived at `app/webview/survey-archive/webview-survey.tsx`.
- New submissions are disabled in `app/api/webview/survey/route.ts`.

## Channel configuration (brand)

One deployment serves one channel. Set `NEXT_PUBLIC_BHASKAR_BRAND` in the
project's environment variables (App Builder → Environment Variables → "This
branch"), then the logo, `<html lang>`, accent colour and font family follow:

| `NEXT_PUBLIC_BHASKAR_BRAND` | Channel | Font |
| --- | --- | --- |
| `bhaskar` (default), alias `db` | Dainik Bhaskar, Hindi | Noto Sans Devanagari UI |
| `divyabhaskar`, alias `dvb` | Divya Bhaskar, Gujarati | Divya Bhaskar Gujarati face |
| `divyamarathi`, alias `dvm` | Divya Marathi, Marathi | Noto Sans Devanagari UI |
| `englishbhaskar`, alias `dbe` | Bhaskar English, English | Lato |
| `moneybhaskar`, alias `mb` | Money Bhaskar, Hindi | Noto Sans Devanagari UI |

- `lib/brand.ts` — channel config: name, `lang`, accent, logo paths, font family.
- `components/brand/brand-logo.tsx` — `BrandLogo` (theme aware) and
  `RoundedBrandLogo`.
- `public/brands/<brand>/` — `logo.svg`, `logo-dark.svg`, `rounded-logo.svg`,
  copied from `bhaskar-frontend` (`src/assets/images`).
- `app/fonts/` — channel font files; wired up in `lib/fonts.ts` with
  `next/font/local`. Only the active channel's family is applied and preloaded.

## Theme

`app/globals.css` carries the Bhaskar design tokens from `bhaskar-frontend`
(`src/client/_variables.scss`, `light-scheme.scss`, `dark-scheme.scss`) with a
light value in `:root` and a dark value in `.dark`, plus the shadcn/ui tokens
the components are built on.

They are exposed as Tailwind utilities, all with `dark:` support:
`bg-surface`, `bg-surface-raised`, `text-ink`, `text-ink-muted`,
`text-ink-subtle`, `border-hairline`, `bg-brand-accent`, `text-link`,
`bg-navbar`, `border-separator`, `bg-feed-hover`, `text-success`, `text-error`,
and `pt-navbar` / `h-navbar` for the 63px native navbar.

Dark mode is class based: `<ThemeProvider>` wraps `next-themes` with
`attribute="class"` and `enableSystem`, so the OS preference is applied before
the first paint. Use `dark:` utilities, not `prefers-color-scheme` media
queries.
