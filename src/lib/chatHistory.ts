import { getDb } from "./db";

export interface StoredMessage {
  role: "user" | "assistant";
  content: string;
}

export function loadHistory(sessionId: string, limit = 20): StoredMessage[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT role, content FROM chat_messages WHERE session_id = ? ORDER BY id ASC LIMIT ?`
    )
    .all(sessionId, limit) as unknown as StoredMessage[];
  return rows;
}

export function appendMessage(sessionId: string, role: "user" | "assistant", content: string) {
  const db = getDb();
  db.prepare(
    `INSERT INTO chat_messages (session_id, role, content) VALUES (?, ?, ?)`
  ).run(sessionId, role, content);
}
