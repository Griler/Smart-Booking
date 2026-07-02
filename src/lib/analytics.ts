import { getDb } from "./db";

export function logEvent(name: string, metadata?: Record<string, unknown>, sessionId?: string) {
  const db = getDb();
  db.prepare(
    `INSERT INTO analytics_events (name, metadata, session_id) VALUES (?, ?, ?)`
  ).run(name, metadata ? JSON.stringify(metadata) : null, sessionId ?? null);
}

export function listRecentEvents(limit = 50) {
  const db = getDb();
  return db
    .prepare(`SELECT * FROM analytics_events ORDER BY id DESC LIMIT ?`)
    .all(limit);
}
