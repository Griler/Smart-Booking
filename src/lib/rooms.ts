import { getDb } from "./db";

export interface Room {
  id: string;
  name: string;
  capacity: number;
  location: string;
  amenities: string;
  hourlyRate: number;
}

interface RoomRow {
  id: string;
  name: string;
  capacity: number;
  location: string;
  amenities: string;
  hourly_rate: number;
}

function mapRoom(row: RoomRow): Room {
  return {
    id: row.id,
    name: row.name,
    capacity: row.capacity,
    location: row.location,
    amenities: row.amenities,
    hourlyRate: row.hourly_rate,
  };
}

export function listRooms(): Room[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM rooms ORDER BY capacity ASC").all() as unknown as RoomRow[];
  return rows.map(mapRoom);
}

function timeRangesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return startA < endB && startB < endA;
}

/** Rooms that fit `minCapacity` and have no confirmed booking overlapping the requested window. */
export function findAvailableRooms(params: {
  date: string;
  startTime: string;
  endTime: string;
  minCapacity: number;
}): Room[] {
  const db = getDb();
  const { date, startTime, endTime, minCapacity } = params;

  const candidateRooms = db
    .prepare("SELECT * FROM rooms WHERE capacity >= ? ORDER BY capacity ASC")
    .all(minCapacity) as unknown as RoomRow[];

  const bookingsOnDate = db
    .prepare(
      "SELECT room_id, start_time, end_time FROM bookings WHERE date = ? AND status = 'confirmed'"
    )
    .all(date) as unknown as { room_id: string; start_time: string; end_time: string }[];

  const bookingsByRoom = new Map<string, { start_time: string; end_time: string }[]>();
  for (const booking of bookingsOnDate) {
    const list = bookingsByRoom.get(booking.room_id) ?? [];
    list.push(booking);
    bookingsByRoom.set(booking.room_id, list);
  }

  return candidateRooms
    .filter((room) => {
      const existingBookings = bookingsByRoom.get(room.id) ?? [];
      return !existingBookings.some((b) =>
        timeRangesOverlap(startTime, endTime, b.start_time, b.end_time)
      );
    })
    .map(mapRoom);
}

export function getRoomById(roomId: string): Room | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM rooms WHERE id = ?").get(roomId) as unknown as
    | RoomRow
    | undefined;
  return row ? mapRoom(row) : null;
}
