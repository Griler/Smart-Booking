import { NextResponse } from "next/server";
import { listRecentEvents } from "@/lib/analytics";

export async function GET() {
  return NextResponse.json({ events: listRecentEvents() });
}
