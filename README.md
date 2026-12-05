# Eventify

Nền tảng khám phá sự kiện và đặt vé trực tuyến: chọn ghế trên sơ đồ tương tác, giữ chỗ có thời hạn, thanh toán mô phỏng và nhận vé điện tử có mã QR.

Đồ án môn SE347 — Công nghệ Web và Ứng dụng.

## Cấu trúc

```
apps/web            React 19 + Vite + TypeScript + Tailwind CSS
apps/api            NestJS 11 + Prisma + PostgreSQL
packages/contracts  Kiểu dữ liệu API dùng chung cho web và api
deploy/             Cụm Docker Compose chạy thật, Caddyfile, mẫu biến môi trường
docs/               ADR, API contract, hướng dẫn triển khai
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
```

Vite chuyển tiếp `/api` sang cổng 3100, nên web và API dùng chung cookie đăng nhập.

| Cổng | Dịch vụ                                          |
| ---- | ------------------------------------------------ |
| 5173 | Web (Vite)                                       |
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

## Triển khai

```bash
cd deploy
cp .env.example .env                          # điền POSTGRES_PASSWORD, JWT_SECRET, WEB_ORIGIN
docker compose up -d --build                  # PostgreSQL, migrate, API và Caddy
```

Caddy phục vụ web và chuyển tiếp `/api` sang API trên cùng một origin, giống proxy của Vite lúc phát triển. Workflow `.github/workflows/deploy.yml` build ảnh và cập nhật máy chủ qua SSH sau khi CI xanh trên `main`.

Chi tiết (VPS, Vast.ai, HTTPS, dữ liệu mẫu, quay về phiên bản trước): [docs/deploy.md](docs/deploy.md).

## Quy trình Git

| Nhánh                 | Mục đích                 |
| --------------------- | ------------------------ |
| `main`                | Phiên bản ổn định        |
| `develop`             | Tích hợp các chức năng   |
| `feature/EVT-xx-name` | Phát triển một chức năng |
| `fix/EVT-xx-name`     | Sửa lỗi                  |

Commit theo Conventional Commits: `feat(booking): ...`, `fix(auth): ...`.
