import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { runAgentTurn } from "@/lib/claude";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  const sessionId = typeof body?.sessionId === "string" && body.sessionId ? body.sessionId : randomUUID();

  if (!message) {
    return NextResponse.json({ error: "Thiếu nội dung tin nhắn." }, { status: 400 });
  }

  try {
    const reply = await runAgentTurn(sessionId, message);
    return NextResponse.json({ sessionId, reply });
  } catch (err) {
    console.error("Chat agent error:", err);
    return NextResponse.json(
      { error: "Có lỗi xảy ra khi xử lý yêu cầu. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}
