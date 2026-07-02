# SmartBooking Assistant

Trợ lý AI đặt phòng họp coworking bằng ngôn ngữ tự nhiên. Người dùng nhắn kiểu
*"cần phòng họp 4 người chiều mai"*, Claude tự phân tích ý định (ngày / giờ /
sức chứa), kiểm tra phòng trống thật trong database, đề xuất lựa chọn, và tự
ghi booking sau khi người dùng xác nhận.

## Kiến trúc

- **Next.js 16 (App Router) + TypeScript + Tailwind v4** — frontend và API nằm
  chung một repo, không cần backend riêng.
- **`node:sqlite`** (built-in trong Node.js, không cần cài driver/engine
  ngoài) làm database — bảng `rooms`, `bookings`, `chat_messages`,
  `analytics_events`. Phòng mẫu được seed tự động khi khởi động lần đầu.
- **Claude API (`@anthropic-ai/sdk`, model `claude-opus-4-8`)** đóng vai trò
  agent thật sự: Claude tự quyết định khi nào cần gọi tool
  `search_available_rooms` (đọc DB) và `create_booking` (ghi DB), không phải
  code cứng luồng if/else. Vòng lặp tool-use nằm trong `src/lib/claude.ts`.

```
src/
  app/
    page.tsx                 # Trang chat
    api/chat/route.ts        # Endpoint chính — chạy agent loop
    api/rooms/route.ts        # Danh sách phòng (debug/demo)
    api/bookings/route.ts     # Danh sách booking đã tạo
    api/analytics/route.ts    # Xem log sự kiện gần đây
  components/ChatWindow.tsx   # UI chat (Tailwind)
  lib/
    db.ts            # Kết nối + schema + seed SQLite
    rooms.ts          # Query phòng / kiểm tra trống lịch
    bookings.ts        # Tạo booking (double-check trống trước khi ghi)
    chatHistory.ts      # Lưu lịch sử hội thoại theo session
    claude.ts           # Agent loop: system prompt + tool definitions + vòng lặp tool_use
    analytics.ts         # Ghi/đọc sự kiện (chat_message_received, booking_created, ...)
```

## Chạy thử

1. Cài dependencies:
   ```bash
   npm install
   ```
2. Tạo `.env` từ mẫu và điền API key của bạn (lấy tại
   [platform.claude.com](https://platform.claude.com)):
   ```bash
   cp .env.example .env
   # ANTHROPIC_API_KEY=sk-ant-...
   ```
3. Chạy dev server:
   ```bash
   npm run dev
   ```
4. Mở [http://localhost:3000](http://localhost:3000) và thử nhắn:
   - "cần phòng họp 4 người chiều mai"
   - "đặt phòng cho 8 người sáng thứ 5, khoảng 2 tiếng"

Database SQLite được tạo tự động tại `data/smartbooking.db` (đã gitignore),
kèm 5 phòng mẫu (Sunflower, Orchid, Lotus, Bamboo, Jasmine) với sức chứa và
tiện ích khác nhau.

## Deploy lên Vercel

App dùng `node:sqlite` (file SQLite cục bộ) nên **không phù hợp chạy trên
Vercel serverless** ở dạng hiện tại — mỗi lần deploy/scale, filesystem sẽ bị
reset và mất dữ liệu. Để deploy production thật, đổi `src/lib/db.ts` sang một
database có địa chỉ mạng (ví dụ Supabase/Postgres hoặc Turso/LibSQL) — phần
còn lại của app (routes, agent loop, UI) không cần đổi vì tầng data đã được
tách riêng trong `src/lib/`. Với mục đích demo/chấm điểm, chạy local hoặc
deploy lên một VPS/container có filesystem bền vững là đơn giản nhất.

## Cách mình dùng AI khi build dự án này

Toàn bộ khung dự án — schema database, các API routes, agent loop tool-use,
UI chat — được dựng bằng Claude Code trong một phiên làm việc:

- **Ban đầu định dùng Prisma + SQLite** như kế hoạch gốc, nhưng môi trường
  build chặn tải native query-engine binary của Prisma qua proxy (lỗi
  `ECONNRESET` lặp lại nhiều lần). Thay vì cố vá lỗi mạng, mình đổi hướng
  sang `node:sqlite` — module SQLite built-in của Node 22+, không cần tải gì
  thêm, vẫn giữ được đúng tinh thần "SQL thật, có schema, có index". Đây là
  một quyết định thực tế khi build với AI: gặp lỗi hạ tầng thì đổi công cụ
  thay vì đấu tranh với nó.
- **Agent logic** được thiết kế theo đúng pattern tool-use của Claude API:
  hai tool (`search_available_rooms`, `create_booking`) được định nghĩa với
  JSON schema, Claude tự quyết định gọi tool nào, khi nào cần hỏi lại người
  dùng (thiếu ngày/giờ/tên), và khi nào đã đủ điều kiện để ghi booking — thay
  vì hard-code luồng hội thoại.
- Sau khi code xong, mình chạy `next build` + `tsc --noEmit` để bắt lỗi type,
  khởi động dev server và gọi thử `/api/rooms`, `/api/bookings` để xác nhận
  tầng database hoạt động đúng trước khi bàn giao.

## Việc còn lại (gợi ý cho bạn)

- [ ] Điền `ANTHROPIC_API_KEY` thật và test hội thoại end-to-end.
- [ ] Nếu deploy thật lên Vercel: đổi `db.ts` sang Postgres/LibSQL (network
      database) thay vì SQLite file cục bộ.
- [ ] Thêm xác thực người dùng nếu cần phân biệt nhiều khách hàng đặt phòng.
- [ ] Trang xem lịch/booking admin đơn giản (đã có sẵn `/api/bookings` và
      `/api/analytics` để dựng UI phía trên).
