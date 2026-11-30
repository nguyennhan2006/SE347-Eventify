# Eventify

Nền tảng khám phá sự kiện và đặt vé trực tuyến: chọn ghế trên sơ đồ tương tác, giữ chỗ có thời hạn, thanh toán mô phỏng và nhận vé điện tử có mã QR.

Đồ án môn SE347 — Công nghệ Web và Ứng dụng.

## Cấu trúc

```
apps/web            React 19 + Vite + TypeScript + Tailwind CSS
apps/api            NestJS 11 + Prisma + PostgreSQL
packages/contracts  Kiểu dữ liệu API dùng chung cho web và api
docs/               ADR, API contract
```

## Quy trình Git

| Nhánh                 | Mục đích                          |
| --------------------- | --------------------------------- |
| `main`                | Phiên bản ổn định                 |
| `develop`             | Tích hợp các chức năng            |
| `feature/EVT-xx-name` | Phát triển một chức năng          |
| `fix/EVT-xx-name`     | Sửa lỗi                           |

Commit theo Conventional Commits: `feat(booking): ...`, `fix(auth): ...`.
