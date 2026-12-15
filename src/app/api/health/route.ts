import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "nexora-crm",
    phase: "01-foundation-ui",
    timestamp: new Date().toISOString(),
  });
}
