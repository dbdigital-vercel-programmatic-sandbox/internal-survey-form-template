/**
 * Channel (brand) configuration for the survey template.
 *
 * One deployment serves one channel, the same way `bhaskar-frontend` is built
 * once per website. Set `NEXT_PUBLIC_BHASKAR_BRAND` in the project's
 * environment variables (App Builder → Environment Variables, "This branch")
 * and the logo, lang attribute, accent colour and font family follow.
 *
 * Values mirror `bhaskar-frontend`:
 * - logos: `src/assets/images/logo.{brand}.inline.svg` and
 *   `rounded-logo.{brand}.inline.svg`
 * - fonts: `src/assets/fonts/*` per website (`webpack/util/get-plugins.js`)
 * - accent: `--secondary-common-color` in `src/client/_variables.scss`
 */

export const BRAND_IDS = [
  "bhaskar",
  "divyabhaskar",
  "divyamarathi",
  "englishbhaskar",
  "moneybhaskar",
] as const;

export type BrandId = (typeof BRAND_IDS)[number];

export type BrandFontFamily = "devanagari" | "gujarati" | "latin";

export interface BrandConfig {
  /** Channel id, also the folder name under `public/brands` */
  id: BrandId;
  /** Channel name, used for logo alt text */
  name: string;
  /** Channel display name in English */
  nameEn: string;
  /** Value for `<html lang>` */
  lang: string;
  /** Brand accent, same token as `--secondary-common-color` in bhaskar-frontend */
  accent: string;
  /** Font family bundled for the channel */
  fontFamily: BrandFontFamily;
  /** Horizontal brand lockup under `public/brands/<id>` */
  logo: {
    light: string;
    dark: string;
    width: number;
    height: number;
  };
  /** Rounded app-icon style logo under `public/brands/<id>` */
  roundedLogo: {
    src: string;
    width: number;
    height: number;
  };
  /** File under `app/fonts` holding the channel's brand font */
  fontFile: string;
}

const BRANDS: Record<BrandId, BrandConfig> = {
  bhaskar: {
    id: "bhaskar",
    name: "दैनिक भास्कर",
    nameEn: "Dainik Bhaskar",
    lang: "hi",
    accent: "#ff8400",
    fontFamily: "devanagari",
    logo: {
      light: "/brands/bhaskar/logo.svg",
      dark: "/brands/bhaskar/logo-dark.svg",
      width: 144,
      height: 50,
    },
    roundedLogo: {
      src: "/brands/bhaskar/rounded-logo.svg",
      width: 52,
      height: 52,
    },
    fontFile: "NotoSansDevanagariUI-Regular.woff2",
  },
  divyabhaskar: {
    id: "divyabhaskar",
    name: "દિવ્ય ભાસ્કર",
    nameEn: "Divya Bhaskar",
    lang: "gu",
    accent: "#ff8400",
    fontFamily: "gujarati",
    logo: {
      light: "/brands/divyabhaskar/logo.svg",
      dark: "/brands/divyabhaskar/logo-dark.svg",
      width: 144,
      height: 50,
    },
    roundedLogo: {
      src: "/brands/divyabhaskar/rounded-logo.svg",
      width: 52,
      height: 52,
    },
    fontFile: "Font-regular-dvb.woff2",
  },
  divyamarathi: {
    id: "divyamarathi",
    name: "दिव्य मराठी",
    nameEn: "Divya Marathi",
    lang: "mr",
    accent: "#ff8400",
    fontFamily: "devanagari",
    logo: {
      light: "/brands/divyamarathi/logo.svg",
      dark: "/brands/divyamarathi/logo-dark.svg",
      width: 122,
      height: 50,
    },
    roundedLogo: {
      src: "/brands/divyamarathi/rounded-logo.svg",
      width: 52,
      height: 52,
    },
    fontFile: "NotoSansDevanagariUI-Regular.woff2",
  },
  englishbhaskar: {
    id: "englishbhaskar",
    name: "Bhaskar English",
    nameEn: "Bhaskar English",
    lang: "en",
    accent: "#ff8400",
    fontFamily: "latin",
    logo: {
      light: "/brands/englishbhaskar/logo.svg",
      dark: "/brands/englishbhaskar/logo-dark.svg",
      width: 150,
      height: 50,
    },
    roundedLogo: {
      src: "/brands/englishbhaskar/rounded-logo.svg",
      width: 52,
      height: 52,
    },
    fontFile: "Lato-Regular.woff2",
  },
  moneybhaskar: {
    id: "moneybhaskar",
    name: "मनी भास्कर",
    nameEn: "Money Bhaskar",
    lang: "hi",
    accent: "#3e9e3e",
    fontFamily: "devanagari",
    logo: {
      light: "/brands/moneybhaskar/logo.svg",
      dark: "/brands/moneybhaskar/logo-dark.svg",
      width: 134,
      height: 50,
    },
    roundedLogo: {
      src: "/brands/moneybhaskar/rounded-logo.svg",
      width: 50,
      height: 50,
    },
    fontFile: "NotoSansDevanagariUI-Regular.woff2",
  },
};

/** Short aliases, so `NEXT_PUBLIC_BHASKAR_BRAND=db` also works. */
const BRAND_ALIASES: Record<string, BrandId> = {
  db: "bhaskar",
  dainikbhaskar: "bhaskar",
  dainik: "bhaskar",
  dvb: "divyabhaskar",
  dvm: "divyamarathi",
  dbe: "englishbhaskar",
  english: "englishbhaskar",
  mb: "moneybhaskar",
  dmm: "moneybhaskar",
};

export const normalizeBrandId = (value?: string | null): BrandId | null => {
  if (!value) return null;

  const key = value.trim().toLowerCase().replace(/[\s_-]/g, "");

  if (key in BRANDS) return key as BrandId;

  return BRAND_ALIASES[key] ?? null;
};

const configuredBrand =
  normalizeBrandId(process.env.NEXT_PUBLIC_BHASKAR_BRAND) ?? "bhaskar";

export const brand: BrandConfig = BRANDS[configuredBrand];

export const brandId: BrandId = brand.id;

export const isBrandId = (value: string): value is BrandId =>
  value in BRANDS;
