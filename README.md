# Eventify

Nền tảng khám phá sự kiện và đặt vé trực tuyến: chọn ghế trên sơ đồ tương tác, giữ chỗ có thời hạn, thanh toán mô phỏng và nhận vé điện tử có mã QR.

Đồ án môn SE347 — Công nghệ Web và Ứng dụng.

## Cấu trúc

```
apps/web            React 19 + Vite + TypeScript + Tailwind CSS
apps/web-angular    Angular 21 (signals, không zone.js) + CSS thuần, cùng API, để so sánh
apps/web-rose       Bản sao apps/web với bảng màu hồng đỏ; đổi màu: 10 dòng --palette-* đầu src/styles.css
apps/api            NestJS 11 + Prisma + PostgreSQL
packages/contracts  Kiểu dữ liệu API dùng chung cho web và api
docs/               ADR, API contract
```

Không dùng npm workspaces (ổ dự án là exFAT, không tạo được symlink): mỗi app có `node_modules` riêng, script ở gốc gọi vào app bằng `npm --prefix`.

## Chạy trên máy

Cần Node 24 (xem `.nvmrc`) và Docker.

```bash
npm install                                   # cài gốc, rồi tự cài apps/api và apps/web
cp apps/api/.env.example apps/api/.env        # sửa JWT_SECRET nếu muốn
npm run db:up                                 # PostgreSQL 17 trên cổng 5434
npm run db:migrate
npm run db:seed                               # sự kiện, địa điểm, sơ đồ ghế mẫu
npm run dev:api                               # http://localhost:3100/api/v1
npm run dev:web                               # http://localhost:5173
npm run dev:web-rose                          # http://localhost:5175 (bản bảng màu mới)
```

Vite chuyển tiếp `/api` sang cổng 3100, nên web và API dùng chung cookie đăng nhập.

**Dữ liệu demo.** Seed tạo:

- 28 sự kiện, 7 thể loại;
- 5 địa điểm ở Hà Nội, TP.HCM, Đà Nẵng, Nha Trang và Cần Thơ;
- 12 nghệ sĩ **hư cấu** (tên, tiểu sử, bài hát đều tự đặt; ảnh là ảnh sân khấu minh họa từ Unsplash, không phải ảnh người thật mang tên đó) cùng đội hình cho 17 sự kiện. Ba sự kiện có "nghệ sĩ bí ẩn" công bố sau 1, 2, 4 và 6 ngày; trước giờ công bố API không trả tên;
- 60 tài khoản fan theo dõi nghệ sĩ ngẫu nhiên, nên số người theo dõi là số thật trong DB.

Ngày diễn tính từ lúc chạy seed, trải đều trong khoảng 2 tháng tới. Riêng các dịp lễ giữ đúng ngày:

- Giáng sinh: 24–25/12;
- Countdown: 31/12;
- Lễ hội Xuân: 30–31/01/2027.

Tài khoản `demo@eventify.vn` / `Eventify@123` có sẵn:

- vé cho một suất tối nay;
- hai suất trùng giờ;
- một suất đã diễn ra;
- vài sự kiện đang theo dõi, trong đó có sự kiện sắp mở bán;
- theo dõi KAIA và Sóng Đêm, nên các show của hai nghệ sĩ này cũng nằm trong Lịch.

**Sáng hôm trình bày, chạy lại `npm run db:seed`** để các mốc "tối nay", "mở bán ngày mai" đúng với ngày đó. Lệnh này xoá đơn hàng tạo thử trước đó.

| Cổng | Dịch vụ                                          |
| ---- | ------------------------------------------------ |
| 5173 | Web (Vite)                                       |
| 5175 | Web bảng màu mới (apps/web-rose)                 |
| 3100 | API (NestJS), tài liệu Swagger ở `/api/docs`     |
| 5434 | PostgreSQL (tránh 5432 của máy và 5433 MusicBox) |

### Tài khoản demo

Mật khẩu chung: `Eventify@123`

| Email                   | Vai trò     |
| ----------------------- | ----------- |
| `demo@eventify.vn`      | Khách hàng  |
| `organizer@eventify.vn` | Ban tổ chức |
| `admin@eventify.vn`     | Quản trị    |

Thanh toán là mô phỏng: thẻ có 4 số cuối `0002` bị từ chối, thẻ khác thành công.

## Kiểm tra

```bash
npm run lint
npm run typecheck
npm test                                      # unit test API (Jest) và web (Vitest)
npm --prefix apps/api run test:e2e            # tranh ghế đồng thời, thanh toán lặp (cần DB)
npm run build
```

CI (`.github/workflows/ci.yml`) chạy đủ các bước trên với PostgreSQL dựng trong job.

## Quy trình Git

| Nhánh                 | Mục đích                 |
| --------------------- | ------------------------ |
| `main`                | Phiên bản ổn định        |
| `develop`             | Tích hợp các chức năng   |
| `feature/EVT-xx-name` | Phát triển một chức năng |
| `fix/EVT-xx-name`     | Sửa lỗi                  |

Commit theo Conventional Commits: `feat(booking): ...`, `fix(auth): ...`.
