# Triển khai Eventify

Tài liệu này hướng dẫn đưa Eventify lên một máy chủ Linux có Docker: một VPS thông thường, hoặc một máy ảo thuê trên Vast.ai. Toàn bộ cấu hình nằm trong repo, nên ai trong nhóm cũng dựng lại được từ đầu.

## Kiến trúc khi chạy thật

```
Trình duyệt ──▶ Caddy :80 / :443 ──┬─ /api/*     ──▶ api:3100 (NestJS) ──▶ db:5432 (PostgreSQL)
                                   ├─ /assets/*  ──▶ file tĩnh, cache một năm
                                   └─ còn lại    ──▶ index.html (SPA)
```

- Web và API dùng chung một origin, giống proxy của Vite lúc phát triển. Nhờ vậy cookie đăng nhập `HttpOnly; SameSite=Lax` hoạt động mà không cần cấu hình CORS.
- Chỉ Caddy mở cổng ra ngoài. PostgreSQL và API chỉ nghe trong mạng nội bộ của Docker.
- `migrate` là một job chạy một lần: áp dụng các migration còn thiếu rồi thoát. API chỉ khởi động khi job này thành công.
- API không giữ trạng thái trong bộ nhớ (JWT trong cookie, ghế đang giữ nằm trong cơ sở dữ liệu, hết hạn tính lúc đọc), nên không cần cron hay worker chạy kèm.

## Các file

| File                           | Vai trò                                                                        |
| ------------------------------ | ------------------------------------------------------------------------------ |
| `apps/api/Dockerfile`          | Ảnh API: biên dịch TypeScript, chỉ giữ dependency lúc chạy và các migration    |
| `apps/web/Dockerfile`          | Ảnh web: build bằng Vite, phục vụ bằng Caddy                                   |
| `deploy/Caddyfile`             | Reverse proxy: `/api` sang API, phần còn lại là SPA; tự xin chứng chỉ HTTPS    |
| `deploy/docker-compose.yml`    | Cụm chạy thật: `db`, `migrate`, `api`, `web`                                   |
| `deploy/.env.example`          | Mẫu biến môi trường; bản thật là `.env`, không commit                          |
| `.github/workflows/deploy.yml` | Sau khi CI xanh trên `main`: build ảnh, đẩy lên GHCR, SSH vào máy chủ cập nhật |

## Chuẩn bị máy chủ

- Ubuntu 22.04 trở lên, có Docker Engine và Docker Compose v2.
- Mở cổng 80 và 443 (nếu dùng tên miền), cùng cổng SSH.
- Bộ nhớ: lúc rỗi cả cụm dùng khoảng 110 MiB (đo trên máy phát triển: API 55, PostgreSQL 38, Caddy 16). Build ngay trên máy chủ tốn nhiều hơn hẳn; máy nhỏ nên dùng cách 2 để GitHub build hộ.

## Cách 1: build ngay trên máy chủ

```bash
git clone <địa chỉ repo> eventify && cd eventify/deploy
cp .env.example .env          # điền POSTGRES_PASSWORD, JWT_SECRET, WEB_ORIGIN
docker compose up -d --build
```

Cập nhật phiên bản mới:

```bash
git pull
docker compose build
docker compose run --rm migrate   # lỗi thì dừng ở đây, bản cũ vẫn chạy
docker compose up -d
```

## Cách 2: GitHub Actions build, máy chủ chỉ kéo ảnh về

Luồng chạy: push vào `main` → CI xanh → workflow `Deploy` build hai ảnh, đẩy lên GHCR với tag là SHA của commit → SSH vào máy chủ: kéo ảnh mới, chạy migration, ghi SHA đó vào `.env` rồi `docker compose up -d` → gọi `/api/v1/health` để kiểm.

Chuẩn bị một lần trên máy chủ:

```bash
sudo mkdir -p /opt/eventify && sudo chown "$USER" /opt/eventify
# chép deploy/.env.example thành /opt/eventify/.env rồi điền secret
```

Khai báo trong Settings → Secrets and variables → Actions của repo:

| Tên                  | Loại     | Nội dung                                                                  |
| -------------------- | -------- | ------------------------------------------------------------------------- |
| `DEPLOY_HOST`        | secret   | IP hoặc tên miền của máy chủ                                              |
| `DEPLOY_PORT`        | secret   | Cổng SSH; bỏ trống thì dùng 22                                            |
| `DEPLOY_USER`        | secret   | Tài khoản SSH, thuộc nhóm `docker`                                        |
| `DEPLOY_SSH_KEY`     | secret   | Khoá riêng tạo riêng cho việc deploy                                      |
| `DEPLOY_KNOWN_HOSTS` | secret   | Kết quả của `ssh-keyscan -p <cổng> <host>`, đã đối chiếu với máy chủ      |
| `DEPLOY_URL`         | variable | Địa chỉ công khai, ví dụ `https://ve.example.com`; để trống thì bỏ deploy |
| `DEPLOY_PATH`        | variable | Thư mục trên máy chủ; bỏ trống thì dùng `/opt/eventify`                   |

Lưu ý:

- Workflow chỉ có hiệu lực khi file đã nằm trên nhánh mặc định (`main`).
- Ảnh trên GHCR mặc định là riêng tư. Workflow đăng nhập bằng token tạm của chính lượt chạy, nên máy chủ không phải lưu mật khẩu registry.
- Khi chưa đặt `DEPLOY_URL`, workflow vẫn build và đẩy ảnh, chỉ bỏ qua bước lên máy chủ.

## Dữ liệu mẫu

Cơ sở dữ liệu mới tạo chưa có sự kiện nào. Nạp dữ liệu demo (sự kiện, địa điểm, sơ đồ ghế, ba tài khoản mẫu):

```bash
docker compose run --rm migrate node dist/seed/prisma/seed.js
```

Lệnh này **xoá sạch mọi bảng** trước khi nạp. Chỉ chạy một lần lúc dựng môi trường.

## HTTPS

- Có tên miền: trỏ bản ghi A về IP máy chủ, rồi đặt `SITE_ADDRESS=ve.example.com`, `WEB_ORIGIN=https://ve.example.com`, `COOKIE_SECURE=true`. Caddy tự xin và tự gia hạn chứng chỉ Let's Encrypt.
- Chưa có tên miền: giữ `SITE_ADDRESS=:80` và `COOKIE_SECURE=false`, truy cập bằng `http://<IP>`. Nếu đặt `COOKIE_SECURE=true` mà chạy HTTP, trình duyệt sẽ không lưu cookie và không đăng nhập được.

## Chạy trên Vast.ai

Vast.ai là chợ cho thuê GPU, không phải nhà cung cấp VPS, nên có vài khác biệt (theo tài liệu của Vast.ai, liên kết ở cuối mục):

- Instance thường là một container Docker, và Vast.ai không hỗ trợ Docker-in-Docker. Vì vậy không chạy Docker Compose trong đó được.
- Phải thuê loại **VM**, template "Ubuntu 22.04 VM" (có sẵn Docker; tài liệu nêu đúng mục đích "Docker Compose applications"). VM đang ở giai đoạn beta: chỉ có trên GPU phổ thông, khởi động có thể mất hàng chục phút, và chỉ kết nối bằng SSH.
- Mở cổng bằng tuỳ chọn `-p 8081:8081` trong Docker Options của template, rồi đặt `HTTP_PORT=8081` trong `.env`. Cổng trong được ánh xạ ra một cổng ngoài **ngẫu nhiên** trên IP công khai dùng chung; xem ở nút "IP Port Info" (dạng `65.130.162.74:33526 -> 8081/tcp`).
- Vì cổng ngoài không phải 80 hay 443, Caddy không tự xin chứng chỉ được. Giữ `SITE_ADDRESS=:80`, đặt `WEB_ORIGIN=http://<IP>:<cổng ngoài>` và `COOKIE_SECURE=false`.
- Dữ liệu nằm trên đĩa của máy thuê: huỷ máy là mất. Sao lưu trước khi trả máy.

Vast.ai hợp cho một buổi demo ngắn hoặc khi nhóm đã có sẵn tín dụng. Chạy lâu dài, có tên miền và HTTPS thì VPS đơn giản hơn.

Nguồn: [Virtual Machines](https://docs.vast.ai/documentation/instances/templates/virtual-machines), [Networking & Ports](https://docs.vast.ai/documentation/instances/connect/networking), [Instances FAQ](https://docs.vast.ai/documentation/reference/faq/instances).

## Vận hành

```bash
docker compose ps                         # trạng thái từng dịch vụ
docker compose logs -f api                # log của API
docker compose logs migrate               # migration nào vừa được áp dụng
docker compose exec db pg_dump -U eventify eventify | gzip > backup-$(date +%F).sql.gz
```

Quay về phiên bản trước: sửa `IMAGE_TAG` trong `.env` thành SHA cũ rồi chạy `docker compose up -d`. Ảnh của bảy ngày gần nhất vẫn còn trên máy chủ nên không cần kéo lại. Migration không tự lùi: nếu phiên bản mới đã đổi cấu trúc bảng thì phải viết migration đảo ngược.

Migration chạy trước khi thay container (`docker compose run --rm migrate`). Nếu nó lỗi, lệnh cập nhật dừng ở đó và bản cũ vẫn phục vụ. Chạy thẳng `docker compose up -d` với một migration lỗi thì khác: Compose gỡ API cũ trước khi chạy `migrate`, nên trang ngừng cho tới khi sửa xong. Vì migration được áp dụng lúc bản cũ còn chạy, nó phải tương thích với bản đó: thêm cột hay bảng ở lần phát hành này, xoá ở lần sau.

Mỗi lần cập nhật, Compose tạo lại cả API lẫn Caddy, và Caddy chỉ bật lại khi API mới đã khoẻ. Trong lúc đó trang ngừng phục vụ: khoảng 16 giây trên máy phát triển.

## Đã kiểm thử gì

Đã chạy trên máy phát triển (Docker 28, Compose v2.34):

- Build hai ảnh; `docker compose up -d` từ máy chưa có ảnh nào.
- `migrate` áp dụng migration rồi thoát với mã 0; chạy `up -d` lần hai không tạo lại API.
- Cho `migrate` lỗi lúc cập nhật: chạy nó trước bằng `docker compose run` thì API cũ vẫn chạy và `/api/v1/health` vẫn trả 200; chạy thẳng `up -d` thì trang ngừng phục vụ.
- `/api/v1/health` qua Caddy; SPA trả `index.html` cho đường dẫn lạ; file trong `/assets` có `Cache-Control: immutable`; asset không tồn tại trả 404.
- Nạp dữ liệu mẫu, đăng nhập qua proxy: cookie `HttpOnly; SameSite=Lax`, thêm `Secure` khi `COOKIE_SECURE=true`.
- Chế độ HTTPS của Caddy với `SITE_ADDRESS=localhost` (chứng chỉ nội bộ).
- API chạy bằng user `node` (không phải root) và tắt êm khi nhận SIGTERM.
- Đặt `JWT_SECRET` ngắn hơn 32 ký tự: API từ chối khởi động, `up -d` báo lỗi sau 13 giây và Caddy không được bật.
- Một lần cập nhật bình thường: gọi `/api/v1/health` mỗi 0,2 giây thì thấy trang ngừng phục vụ khoảng 16 giây.
- `actionlint` cho `deploy.yml`.

Chưa kiểm được ở đây: một lượt chạy thật của workflow `Deploy` trên GitHub, chứng chỉ Let's Encrypt với tên miền thật, và máy VM trên Vast.ai.
