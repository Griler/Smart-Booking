import { NextResponse } from "next/server";
import { listRooms } from "@/lib/rooms";

export async function GET() {
  return NextResponse.json({ rooms: listRooms() });
}
