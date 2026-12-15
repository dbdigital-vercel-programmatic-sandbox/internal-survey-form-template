import { Geist_Mono, Inter } from "next/font/google"

import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { brand } from "@/lib/brand"
import { brandFont } from "@/lib/fonts"
import { cn } from "@/lib/utils"

/**
 * Inter is only the latin fallback of the channel font (numerals, latin text in
 * Hindi copy). The channel family itself comes from `lib/fonts.ts`.
 */
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" })

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang={brand.lang}
      data-brand={brand.id}
      suppressHydrationWarning
      className={cn(
        "antialiased",
        fontMono.variable,
        "font-sans",
        inter.variable,
        brandFont.variable
      )}
    >
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  )
}
