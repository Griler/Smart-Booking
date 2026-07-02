"use client";

import { useEffect, useRef, useState } from "react";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const SESSION_STORAGE_KEY = "smartbooking-session-id";

const SUGGESTIONS = [
  "Cần phòng họp 4 người chiều mai",
  "Đặt phòng cho 8 người sáng thứ 5, khoảng 2 tiếng",
  "Có phòng nào yên tĩnh cho 2 người hôm nay không?",
];

export default function ChatWindow() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Chào bạn! Mình là SmartBooking Assistant 👋 Bạn cần đặt phòng họp thế nào? Ví dụ: \"cần phòng họp 4 người chiều mai\".",
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stored = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (stored) setSessionId(stored);
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, isLoading]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;

    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setInput("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed, sessionId }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error ?? "Đã có lỗi xảy ra.");
      }

      if (data.sessionId) {
        setSessionId(data.sessionId);
        window.localStorage.setItem(SESSION_STORAGE_KEY, data.sessionId);
      }

      setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: err instanceof Error ? err.message : "Đã có lỗi xảy ra, vui lòng thử lại.",
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="flex flex-col h-full w-full max-w-2xl mx-auto border border-black/10 dark:border-white/15 rounded-2xl overflow-hidden shadow-sm bg-white dark:bg-neutral-900">
      <header className="px-5 py-4 border-b border-black/10 dark:border-white/15 bg-neutral-50 dark:bg-neutral-800">
        <h1 className="text-lg font-semibold">SmartBooking Assistant</h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          Đặt phòng họp coworking bằng ngôn ngữ tự nhiên
        </p>
      </header>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm whitespace-pre-wrap leading-relaxed ${
                m.role === "user"
                  ? "bg-blue-600 text-white rounded-br-sm"
                  : "bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 rounded-bl-sm"
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="max-w-[80%] rounded-2xl rounded-bl-sm px-4 py-2 text-sm bg-neutral-100 dark:bg-neutral-800 text-neutral-500">
              Đang soạn phản hồi...
            </div>
          </div>
        )}
      </div>

      {messages.length <= 1 && (
        <div className="px-4 pb-2 flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => sendMessage(s)}
              className="text-xs px-3 py-1.5 rounded-full border border-black/10 dark:border-white/15 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="flex items-center gap-2 border-t border-black/10 dark:border-white/15 p-3"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Nhập yêu cầu đặt phòng..."
          className="flex-1 rounded-full border border-black/10 dark:border-white/15 bg-transparent px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
          disabled={isLoading}
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="rounded-full bg-blue-600 text-white px-4 py-2 text-sm font-medium disabled:opacity-40 hover:bg-blue-700 transition-colors"
        >
          Gửi
        </button>
      </form>
    </div>
  );
}
