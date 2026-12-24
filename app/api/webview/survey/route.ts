import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"

const SURVEY_CLOSED_MESSAGE =
  "दैनिक भास्कर एप के सर्वे में शामिल होने का समय खत्म हो चुका है।"

// This route is public. Never return a stored response for a user id or phone
// number sent by the caller: knowing either one does not prove identity. If a
// survey needs to restore a submission, verify the user on the server first.
export async function GET() {
  return NextResponse.json({
    submission: null,
    closed: true,
    message: SURVEY_CLOSED_MESSAGE,
  })
}

export async function POST() {
  return NextResponse.json(
    {
      error: SURVEY_CLOSED_MESSAGE,
      closed: true,
    },
    { status: 410 }
  )
}
