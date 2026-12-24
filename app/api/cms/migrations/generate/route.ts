import { execSync } from "child_process"
import { NextResponse } from "next/server"
import { authorizeMigrationRequest } from "@/lib/internal/migrations-auth"

export async function POST(request: Request) {
  const unauthorized = await authorizeMigrationRequest(request)
  if (unauthorized) return unauthorized

  try {
    const output = execSync("npx drizzle-kit generate", {
      cwd: process.cwd(),
      encoding: "utf-8",
      timeout: 30_000,
    })
    return NextResponse.json({ success: true, output, error: null })
  } catch (e) {
    const message =
      e instanceof Error
        ? (e as Error & { stderr?: string }).stderr || e.message
        : String(e)
    return NextResponse.json(
      { success: false, output: null, error: message },
      { status: 500 },
    )
  }
}
