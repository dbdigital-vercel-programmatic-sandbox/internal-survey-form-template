import localFont from "next/font/local";

import { brand } from "@/lib/brand";

/**
 * Channel font configuration.
 *
 * Each channel ships the same family the apps and websites use, so text is
 * already warm in the webview cache and metrics match the native screens:
 * - Hindi / Marathi (`bhaskar`, `divyamarathi`, `moneybhaskar`) →
 *   Noto Sans Devanagari UI, 400 / 600 / 700
 * - Gujarati (`divyabhaskar`) → the Divya Bhaskar Gujarati face
 * - English (`englishbhaskar`) → Lato 400 / 700
 *
 * Files live in `app/fonts` and mirror `bhaskar-frontend`'s `src/assets/fonts`.
 * Only the active channel's family is applied on `<html>`, so a deployment
 * downloads one family, not three. `preload` stays false on purpose: next/font
 * requires literal config values, and preloading every family would fetch all
 * of them. The active family is fetched on first paint with `display: swap`.
 */

const devanagari = localFont({
  src: [
    {
      path: "../app/fonts/NotoSansDevanagariUI-Regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../app/fonts/NotoSansDevanagariUI-SemiBold.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "../app/fonts/NotoSansDevanagariUI-Bold.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-brand",
  display: "swap",
  adjustFontFallback: false,
  preload: false,
});

const gujarati = localFont({
  src: [
    {
      path: "../app/fonts/Font-regular-dvb.woff2",
      weight: "400",
      style: "normal",
    },
  ],
  variable: "--font-brand",
  display: "swap",
  adjustFontFallback: false,
  preload: false,
});

const latin = localFont({
  src: [
    {
      path: "../app/fonts/Lato-Regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../app/fonts/Lato-Bold.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-brand",
  display: "swap",
  preload: false,
});

const FONTS = { devanagari, gujarati, latin } as const;

/** The active channel's font, ready to be applied on `<html>`. */
export const brandFont = FONTS[brand.fontFamily];
