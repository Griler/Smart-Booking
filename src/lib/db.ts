import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import fs from "node:fs";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "smartbooking.db");

declare global {
  var __smartbookingDb: DatabaseSync | undefined;
}

function createConnection(): DatabaseSync {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS rooms (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      capacity INTEGER NOT NULL,
      location TEXT NOT NULL,
      amenities TEXT NOT NULL,
      hourly_rate INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL REFERENCES rooms(id),
      date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'confirmed',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS analytics_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      metadata TEXT,
      session_id TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_bookings_room_date ON bookings(room_id, date);
    CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON chat_messages(session_id, id);
  `);

  seedRoomsIfEmpty(db);

  return db;
}

function seedRoomsIfEmpty(db: DatabaseSync) {
  const row = db.prepare("SELECT COUNT(*) AS count FROM rooms").get() as { count: number };
  if (row.count > 0) return;

  const insert = db.prepare(
    `INSERT INTO rooms (id, name, capacity, location, amenities, hourly_rate) VALUES (?, ?, ?, ?, ?, ?)`
  );

  const rooms = [
    { id: "room-1", name: "Phòng họp Sunflower", capacity: 4, location: "Tầng 2", amenities: "TV màn hình, bảng trắng, wifi tốc độ cao", hourlyRate: 150000 },
    { id: "room-2", name: "Phòng họp Orchid", capacity: 8, location: "Tầng 3", amenities: "Máy chiếu, hệ thống hội nghị video, bảng trắng", hourlyRate: 250000 },
    { id: "room-3", name: "Phòng họp Lotus", capacity: 2, location: "Tầng 1", amenities: "Bàn nhỏ, ổ cắm điện, yên tĩnh", hourlyRate: 80000 },
    { id: "room-4", name: "Phòng họp Bamboo", capacity: 12, location: "Tầng 3", amenities: "Máy chiếu, hệ thống âm thanh, bảng trắng lớn", hourlyRate: 350000 },
    { id: "room-5", name: "Phòng họp Jasmine", capacity: 6, location: "Tầng 2", amenities: "TV màn hình, wifi tốc độ cao", hourlyRate: 180000 },
  ];

  for (const room of rooms) {
    insert.run(room.id, room.name, room.capacity, room.location, room.amenities, room.hourlyRate);
  }
}

export function getDb(): DatabaseSync {
  if (!global.__smartbookingDb) {
    global.__smartbookingDb = createConnection();
  }
  return global.__smartbookingDb;
}
