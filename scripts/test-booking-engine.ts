/**
 * Kiểm thử tầng database + logic đặt phòng mà KHÔNG cần gọi Claude API.
 * Chạy: npx tsx scripts/test-booking-engine.ts
 */
import { findAvailableRooms } from "../src/lib/rooms";
import { createBooking, listBookings } from "../src/lib/bookings";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    process.exitCode = 1;
  } else {
    console.log(`✅ ${message}`);
  }
}

console.log("--- 1. Tìm phòng trống cho 4 người, 14:00-16:00 ---");
const available = findAvailableRooms({
  date: "2026-07-03",
  startTime: "14:00",
  endTime: "16:00",
  minCapacity: 4,
});
console.log(available.map((r) => `${r.name} (sức chứa ${r.capacity})`));
assert(available.length > 0, "Có ít nhất 1 phòng trống cho 4 người");
assert(available.every((r) => r.capacity >= 4), "Tất cả phòng trả về đều đủ sức chứa");

console.log("\n--- 2. Đặt phòng đầu tiên trong danh sách ---");
const target = available[0];
const result = createBooking({
  roomId: target.id,
  date: "2026-07-03",
  startTime: "14:00",
  endTime: "16:00",
  customerName: "Test User",
});
assert(result.ok, `Đặt phòng "${target.name}" thành công`);

console.log("\n--- 3. Thử đặt trùng giờ cùng phòng -> phải bị từ chối ---");
const conflict = createBooking({
  roomId: target.id,
  date: "2026-07-03",
  startTime: "15:00",
  endTime: "17:00",
  customerName: "Another User",
});
assert(!conflict.ok, "Booking trùng giờ bị từ chối đúng như kỳ vọng");

console.log("\n--- 4. Tìm lại phòng cùng khung giờ -> phòng vừa đặt không còn xuất hiện ---");
const afterBooking = findAvailableRooms({
  date: "2026-07-03",
  startTime: "14:00",
  endTime: "16:00",
  minCapacity: 4,
});
assert(
  !afterBooking.some((r) => r.id === target.id),
  "Phòng đã đặt không còn nằm trong danh sách phòng trống"
);

console.log("\n--- 5. Danh sách booking hiện có ---");
console.log(listBookings());

console.log("\nXong. Nếu toàn bộ dòng trên là ✅ thì tầng database + business logic hoạt động đúng.");
