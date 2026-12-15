import Image from "next/image"

import { brand } from "@/lib/brand"
import { cn } from "@/lib/utils"

/**
 * Channel logo, driven by `NEXT_PUBLIC_BHASKAR_BRAND` (see `lib/brand.ts`).
 *
 * The wordmark ink follows the theme, so each channel ships two files: `logo.svg`
 * for light mode and `logo-dark.svg` for dark mode. They are swapped with the
 * `dark:` variant, which keeps the logo crisp without inlining SVG markup.
 */

interface BrandLogoProps {
  /** Extra classes for the logo, e.g. `h-7` or `w-[135px]` */
  className?: string
  /** Rendered height in px; width follows the logo's aspect ratio. Default 28. */
  height?: number
  priority?: boolean
}

export function BrandLogo({
  className,
  height = 28,
  priority = false,
}: BrandLogoProps) {
  const width = Math.round((height * brand.logo.width) / brand.logo.height)

  return (
    <>
      <Image
        src={brand.logo.light}
        alt={brand.nameEn}
        width={width}
        height={height}
        priority={priority}
        unoptimized
        className={cn(className, "dark:hidden")}
      />
      <Image
        src={brand.logo.dark}
        alt=""
        aria-hidden
        width={width}
        height={height}
        priority={priority}
        unoptimized
        className={cn(className, "hidden dark:block")}
      />
    </>
  )
}

interface RoundedBrandLogoProps {
  /** Extra classes for the logo, e.g. `size-12` */
  className?: string
  /** Rendered size in px, the rounded mark is square. Default 40. */
  size?: number
  priority?: boolean
}

/**
 * Rounded, app-icon style channel logo. It carries its own brand colour
 * background, so it looks the same in light and dark mode.
 */
export function RoundedBrandLogo({
  className,
  size = 40,
  priority = false,
}: RoundedBrandLogoProps) {
  return (
    <Image
      src={brand.roundedLogo.src}
      alt={brand.nameEn}
      width={size}
      height={size}
      priority={priority}
      unoptimized
      className={className}
    />
  )
}
