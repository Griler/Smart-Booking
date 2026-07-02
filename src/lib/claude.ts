import Anthropic from "@anthropic-ai/sdk";
import type { MessageParam, Tool, ToolResultBlockParam } from "@anthropic-ai/sdk/resources/messages";
import { findAvailableRooms } from "./rooms";
import { createBooking } from "./bookings";
import { appendMessage, loadHistory } from "./chatHistory";
import { logEvent } from "./analytics";

const MODEL = "claude-opus-4-8";
const MAX_TOOL_ITERATIONS = 6;

const client = new Anthropic();

const tools: Tool[] = [
  {
    name: "search_available_rooms",
    description:
      "Tìm các phòng họp còn trống trong khung giờ và ngày cụ thể, đáp ứng sức chứa tối thiểu. " +
      "Luôn gọi tool này trước khi đề xuất phòng cho người dùng — không tự bịa danh sách phòng. " +
      "Nếu người dùng nói giờ tương đối (vd 'chiều mai', 'sáng thứ 5'), hãy quy đổi sang ngày cụ thể (YYYY-MM-DD) " +
      "và một khung giờ hợp lý (vd 'sáng' = 08:00-11:00, 'chiều' = 14:00-16:00, 'tối' = 18:00-20:00) trước khi gọi.",
    input_schema: {
      type: "object",
      properties: {
        date: {
          type: "string",
          description: "Ngày cần đặt phòng, định dạng YYYY-MM-DD.",
        },
        start_time: {
          type: "string",
          description: "Giờ bắt đầu, định dạng 24h HH:mm.",
        },
        end_time: {
          type: "string",
          description: "Giờ kết thúc, định dạng 24h HH:mm.",
        },
        min_capacity: {
          type: "integer",
          description: "Số người tối thiểu phòng cần chứa được.",
        },
      },
      required: ["date", "start_time", "end_time", "min_capacity"],
      additionalProperties: false,
    },
  },
  {
    name: "create_booking",
    description:
      "Đặt phòng họp trong database. Chỉ gọi tool này SAU KHI đã xác nhận lại với người dùng phòng, ngày, " +
      "khung giờ, và đã có tên người đặt (customer_name). Nếu chưa có tên, hãy hỏi người dùng trước.",
    input_schema: {
      type: "object",
      properties: {
        room_id: { type: "string", description: "id của phòng lấy từ kết quả search_available_rooms." },
        date: { type: "string", description: "Ngày đặt phòng, định dạng YYYY-MM-DD." },
        start_time: { type: "string", description: "Giờ bắt đầu, định dạng 24h HH:mm." },
        end_time: { type: "string", description: "Giờ kết thúc, định dạng 24h HH:mm." },
        customer_name: { type: "string", description: "Tên người đặt phòng." },
      },
      required: ["room_id", "date", "start_time", "end_time", "customer_name"],
      additionalProperties: false,
    },
  },
];

function buildSystemPrompt(): string {
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const weekday = now.toLocaleDateString("vi-VN", { weekday: "long" });

  return `Bạn là SmartBooking Assistant — trợ lý AI đặt phòng họp coworking.

Hôm nay là ${weekday}, ngày ${todayIso}. Dùng thông tin này để quy đổi các mốc thời gian tương đối
("hôm nay", "ngày mai", "thứ 5 tuần này"...) sang ngày cụ thể (YYYY-MM-DD).

Quy trình làm việc:
1. Đọc yêu cầu của người dùng, trích xuất: ngày, khung giờ, sức chứa tối thiểu.
2. Nếu thiếu thông tin quan trọng (ví dụ không rõ ngày hoặc số người), hỏi lại ngắn gọn trước khi tìm phòng.
3. Gọi tool search_available_rooms để kiểm tra phòng trống thật trong database — không tự đoán.
4. Trình bày tối đa 3 lựa chọn phù hợp nhất (tên phòng, sức chứa, vị trí, tiện ích, giá/giờ).
5. Khi người dùng chọn một phòng, xác nhận lại đầy đủ thông tin (phòng, ngày, giờ) và hỏi tên người đặt nếu chưa có.
6. Sau khi người dùng xác nhận, gọi tool create_booking để ghi booking vào database.
7. Thông báo kết quả đặt phòng rõ ràng, kèm mã đặt phòng nếu thành công.

Luôn trả lời bằng cùng ngôn ngữ mà người dùng dùng để nhắn tin (mặc định tiếng Việt).
Trả lời ngắn gọn, thân thiện, đúng trọng tâm — không lặp lại toàn bộ thông tin không cần thiết.`;
}

function executeTool(name: string, input: Record<string, unknown>): string {
  if (name === "search_available_rooms") {
    const rooms = findAvailableRooms({
      date: String(input.date),
      startTime: String(input.start_time),
      endTime: String(input.end_time),
      minCapacity: Number(input.min_capacity ?? 0),
    });
    return JSON.stringify({ rooms });
  }

  if (name === "create_booking") {
    const result = createBooking({
      roomId: String(input.room_id),
      date: String(input.date),
      startTime: String(input.start_time),
      endTime: String(input.end_time),
      customerName: String(input.customer_name),
    });
    if (result.ok) {
      logEvent("booking_created", { bookingId: result.booking.id, roomId: result.booking.roomId });
    }
    return JSON.stringify(result);
  }

  return JSON.stringify({ ok: false, error: `Unknown tool: ${name}` });
}

function toApiMessages(history: { role: "user" | "assistant"; content: string }[]): MessageParam[] {
  return history.map((m) => ({ role: m.role, content: m.content }));
}

export async function runAgentTurn(sessionId: string, userMessage: string): Promise<string> {
  logEvent("chat_message_received", { length: userMessage.length }, sessionId);

  const priorHistory = loadHistory(sessionId);
  appendMessage(sessionId, "user", userMessage);

  const messages: MessageParam[] = [
    ...toApiMessages(priorHistory),
    { role: "user", content: userMessage },
  ];

  const system = buildSystemPrompt();
  let finalText = "";

  for (let iteration = 0; iteration < MAX_TOOL_ITERATIONS; iteration++) {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 1024,
      system,
      tools,
      messages,
    });

    const toolUseBlocks = response.content.filter(
      (block): block is Extract<typeof block, { type: "tool_use" }> => block.type === "tool_use"
    );
    const textBlocks = response.content.filter(
      (block): block is Extract<typeof block, { type: "text" }> => block.type === "text"
    );
    finalText = textBlocks.map((b) => b.text).join("\n").trim();

    if (response.stop_reason !== "tool_use" || toolUseBlocks.length === 0) {
      break;
    }

    messages.push({ role: "assistant", content: response.content });

    const toolResults: ToolResultBlockParam[] = toolUseBlocks.map((block) => ({
      type: "tool_result",
      tool_use_id: block.id,
      content: executeTool(block.name, block.input as Record<string, unknown>),
    }));

    messages.push({ role: "user", content: toolResults });
  }

  const reply = finalText || "Xin lỗi, mình chưa xử lý được yêu cầu này. Bạn có thể nói rõ hơn không?";
  appendMessage(sessionId, "assistant", reply);
  logEvent("chat_reply_sent", { length: reply.length }, sessionId);

  return reply;
}
