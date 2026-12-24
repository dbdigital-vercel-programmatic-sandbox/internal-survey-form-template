import { and, eq, isNull } from "drizzle-orm"
import { NextResponse } from "next/server"

import { db } from "@/lib/db"
import { surveyResponses } from "@/lib/db/schema"
import { normalizePhoneNumber } from "@/lib/survey"

export const dynamic = "force-dynamic"

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0, must-revalidate",
} as const

const AUTH_DECODER_URL = `${(
  process.env.WEB_BACKEND_URL ?? "https://prod.bhaskarapi.com"
).replace(/\/$/, "")}/api/1.0/web-backend/auth/decode`

const SURVEY_CLOSED_MESSAGE =
  "दैनिक भास्कर एप के सर्वे में शामिल होने का समय खत्म हो चुका है।"

type DecodedAuthToken = {
  uid?: string
  msisdn?: string | null
}

function databaseUnavailable() {
  return NextResponse.json(
    { error: "DATABASE_URL is not configured." },
    { status: 503, headers: NO_STORE_HEADERS }
  )
}

function unauthorized(message = "Unauthorized.") {
  return NextResponse.json(
    { error: message },
    { status: 401, headers: NO_STORE_HEADERS }
  )
}

/**
 * The bridge hands the webview the app's auth token. Only the web backend can
 * verify and decode it, so the survey never trusts a client-sent user id or
 * phone number.
 */
async function decodeAuthToken(token: string) {
  let response: Response

  try {
    response = await fetch(AUTH_DECODER_URL, {
      headers: { at: token, accept: "application/json" },
      cache: "no-store",
    })
  } catch {
    return { ok: false as const, status: 503 }
  }

  if (response.status === 401 || response.status === 403) {
    return { ok: false as const, status: 401 }
  }

  if (!response.ok) {
    return { ok: false as const, status: 503 }
  }

  const decoded = (await response.json().catch(() => null)) as
    | DecodedAuthToken
    | null

  if (!decoded) {
    return { ok: false as const, status: 503 }
  }

  return { ok: true as const, decoded }
}

async function hasSubmitted(phoneNumber: string) {
  const [submission] = await db
    .select({ id: surveyResponses.id })
    .from(surveyResponses)
    .where(
      and(
        eq(surveyResponses.phoneNumber, phoneNumber),
        isNull(surveyResponses.deletedAt)
      )
    )
    .limit(1)

  return Boolean(submission)
}

/**
 * Answers one question only: has the signed-in phone already responded?
 * Nothing about the response itself is returned.
 */
export async function GET(request: Request) {
  const token = request.headers.get("at")?.trim()

  if (!token) {
    return unauthorized()
  }

  if (!process.env.DATABASE_URL) {
    return databaseUnavailable()
  }

  const result = await decodeAuthToken(token)

  if (!result.ok) {
    return result.status === 401
      ? unauthorized()
      : NextResponse.json(
          { error: "Auth service unavailable." },
          { status: 503, headers: NO_STORE_HEADERS }
        )
  }

  const phoneNumber = normalizePhoneNumber(result.decoded.msisdn)

  if (!phoneNumber) {
    return unauthorized("The auth token has no phone number.")
  }

  try {
    return NextResponse.json(
      { submitted: await hasSubmitted(phoneNumber) },
      { headers: NO_STORE_HEADERS }
    )
  } catch {
    return NextResponse.json(
      { error: "Could not check the survey response." },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }
}

export async function POST() {
  return NextResponse.json(
    {
      error: SURVEY_CLOSED_MESSAGE,
      closed: true,
    },
    { status: 410, headers: NO_STORE_HEADERS }
  )
}
