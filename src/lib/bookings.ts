import { randomUUID } from "node:crypto";
import { getDb } from "./db";
import { findAvailableRooms, getRoomById } from "./rooms";

export interface Booking {
  id: string;
  roomId: string;
  roomName: string;
  date: string;
  startTime: string;
  endTime: string;
  customerName: string;
  status: string;
}

export type CreateBookingResult =
  | { ok: true; booking: Booking }
  | { ok: false; error: string };

export function createBooking(params: {
  roomId: string;
  date: string;
  startTime: string;
  endTime: string;
  customerName: string;
}): CreateBookingResult {
  const room = getRoomById(params.roomId);
  if (!room) {
    return { ok: false, error: `Không tìm thấy phòng có id "${params.roomId}".` };
  }

  const stillAvailable = findAvailableRooms({
    date: params.date,
    startTime: params.startTime,
    endTime: params.endTime,
    minCapacity: 0,
  }).some((r) => r.id === params.roomId);

  if (!stillAvailable) {
    return {
      ok: false,
      error: `Phòng "${room.name}" đã có người đặt trong khung giờ ${params.startTime}-${params.endTime} ngày ${params.date}. Hãy tìm khung giờ hoặc phòng khác.`,
    };
  }

  const db = getDb();
  const id = randomUUID();
  db.prepare(
    `INSERT INTO bookings (id, room_id, date, start_time, end_time, customer_name, status)
     VALUES (?, ?, ?, ?, ?, ?, 'confirmed')`
  ).run(id, params.roomId, params.date, params.startTime, params.endTime, params.customerName);

  return {
    ok: true,
    booking: {
      id,
      roomId: room.id,
      roomName: room.name,
      date: params.date,
      startTime: params.startTime,
      endTime: params.endTime,
      customerName: params.customerName,
      status: "confirmed",
    },
  };
}

export function listBookings(): Booking[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT b.id, b.room_id, r.name AS room_name, b.date, b.start_time, b.end_time, b.customer_name, b.status
       FROM bookings b JOIN rooms r ON r.id = b.room_id
       ORDER BY b.date DESC, b.start_time DESC`
    )
    .all() as unknown as {
    id: string;
    room_id: string;
    room_name: string;
    date: string;
    start_time: string;
    end_time: string;
    customer_name: string;
    status: string;
  }[];

  return rows.map((row) => ({
    id: row.id,
    roomId: row.room_id,
    roomName: row.room_name,
    date: row.date,
    startTime: row.start_time,
    endTime: row.end_time,
    customerName: row.customer_name,
    status: row.status,
  }));
}
