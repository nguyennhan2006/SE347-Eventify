# Thử nghiệm UX và hiệu ứng 3D cho frontend

Nhánh `exp/EVT-04-ux-3d`, tách từ `feature/EVT-02-micro-interactions` (17/12/2026). Làm trước trên `apps/web-angular`; ý nào giữ lại thì chép sang `apps/web` / `apps/web-rose`.

**Đã làm:** #1 thẻ nghiêng theo chuột (`apps/web-angular/src/app/shared/tilt.ts`).

## Prototype trên Vercel

https://eventify-prototype.vercel.app (project `eventify-prototype`, tài khoản Vercel nguyennhan2006; deploy 18/12/2026).

Bản **chỉ xem**: không có API, dữ liệu là ảnh chụp API local lúc deploy. Đăng nhập, giữ ghế, thanh toán đều báo lỗi. Bộ lọc ở trang Khám phá chạy trên trình duyệt, gần giống API (lọc ngày chỉ xét suất gần nhất). Ngày diễn giữ nguyên như lúc chụp, nên deploy lại sau khi `npm run db:seed` nếu cần mốc "tối nay" đúng.

Deploy lại (cần API :3100 và `npm start` của web-angular :5174 đang chạy):

```bash
cd apps/web-angular
PLAYWRIGHT_CORE=<đường dẫn playwright-core> npm run prototype   # build + chụp dữ liệu vào dist/prototype/browser
cd dist/prototype/browser
npx vercel link --yes --project eventify-prototype && npx vercel deploy --prod --yes
```

## Nguyên tắc

- **CSS 3D trước** (`perspective`, `transform-style: preserve-3d`, `rotateX/Y`, `translateZ`, `animation-timeline: view()`): không thêm thư viện. Chỉ dùng Three.js cho đúng một ý cần WebGL thật, và tải lười (`import()` theo route).
- Chỉ animate `transform` và `opacity`; giữ 60 fps trên laptop phổ thông, đo bằng Performance panel trước và sau.
- `prefers-reduced-motion: reduce` thì tắt nghiêng, lật và parallax; chỉ đổi trạng thái tức thì.
- `pointer: coarse` (điện thoại) thì không nghiêng theo chuột; thay bằng hiệu ứng chạm hoặc bỏ.
- Hiệu ứng không được che thông tin: giá, trạng thái ghế, mã QR luôn đọc được ở mọi góc.

## Ý tưởng 3D

| #   | Ở đâu                             | Ý tưởng                                                                                                                                                              | Kỹ thuật                                           | Công sức   |
| --- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ---------- |
| 1   | `event-card`, `artist-card`       | **Thẻ nghiêng theo chuột**: thẻ xoay ±8° theo vị trí con trỏ, ảnh bìa nổi lên (`translateZ`), vệt sáng chạy theo chuột. Viết một directive `appTilt` dùng chung.     | CSS 3D + biến CSS cập nhật từ `pointermove`        | S          |
| 2   | `ticket-stub`, trang vé của tôi   | **Lật vé**: mặt trước là thông tin sự kiện, mặt sau là mã QR; bấm để lật.                                                                                            | `rotateY(180deg)`, `backface-visibility`           | S          |
| 3   | Trang đặt hàng thành công         | **Xé cuống vé**: cuống vé tách theo đường răng cưa và rơi xuống theo quỹ đạo 3D rồi hiện vé điện tử.                                                                 | Hai nửa `clip-path` + keyframes 3D                 | M          |
| 4   | `seat-map`                        | **Góc nhìn từ ghế**: nút "Xem từ ghế này" nghiêng sơ đồ (`rotateX` ~50°) và đẩy camera về phía sân khấu từ ghế đang chọn, để khách đoán được tầm nhìn trước khi mua. | CSS 3D trên khung SVG, tính gốc xoay từ toạ độ ghế | M          |
| 5   | `artist-card` của nghệ sĩ chính   | **Thẻ hologram** kiểu thẻ sưu tập: lớp ánh nhũ đổi màu theo góc nghiêng (dựa trên #1).                                                                               | `conic-gradient` + `mix-blend-mode`                | S (sau #1) |
| 6   | Hero trang chủ                    | **Vòng poster 3D**: các poster sự kiện nổi bật xếp thành vòng quay quanh trục Y, kéo hoặc cuộn để xoay, bấm để mở.                                                   | `rotateY(n * 360deg / N) translateZ(r)`            | M          |
| 7   | Trang thanh toán, phương thức Thẻ | **Thẻ ngân hàng 3D**: thẻ tự lật ra mặt sau khi con trỏ vào ô CVV, số thẻ hiện dần khi gõ.                                                                           | CSS 3D                                             | S          |
| 8   | Ô danh mục trang chủ              | **Khối lập phương lật**: hover thì khối xoay hiện mặt bên có số sự kiện và sự kiện gần nhất.                                                                         | 2 mặt của cube, `rotateX(-90deg)`                  | S          |
| 9   | Trang timeline                    | **Cuộn có chiều sâu**: mục sự kiện tiến từ xa lại gần khi cuộn tới.                                                                                                  | `animation-timeline: view()` + `translateZ`        | S          |
| 10  | Chuyển trang danh sách → chi tiết | **Lật trang**: View Transition xoay ảnh bìa theo trục Y khi mở chi tiết (đã có View Transitions, chỉ thêm keyframes 3D).                                             | `::view-transition-*`                              | S          |
| 11  | Hero sự kiện Vũ Khải              | **Drone show**: vài trăm điểm sáng bay tụ lại thành chữ / hành tinh, khớp mô tả sự kiện.                                                                             | Three.js `Points`, tải lười                        | L          |
| 12  | Chọn ghế (mở rộng của #4)         | **Mô hình nhà thi đấu 3D**: khối khán đài thật, xoay quanh được, xem từ ghế bằng camera.                                                                             | Three.js, cần dữ liệu toạ độ 3D                    | XL         |

S ≈ nửa ngày, M ≈ 1 ngày, L ≈ 2–3 ngày, XL: chỉ làm nếu còn thời gian.

## Ý tưởng UX khác (không 3D)

- Phím tắt `/` để vào ô tìm kiếm, `Esc` để đóng panel.
- Đếm ngược giữ ghế luôn hiện ở góc màn hình (thanh nổi), rung nhẹ khi còn dưới 1 phút.
- Vé điện tử xem được khi mất mạng (PWA, cache trang vé và mã QR).
- Nút "Thêm vào lịch" (tệp `.ics`) và "Chia sẻ" (Web Share API) ở trang chi tiết.
- Cập nhật lạc quan khi theo dõi nghệ sĩ / sự kiện, hoàn tác nếu API lỗi.

## Đề xuất thứ tự

1. **#1 thẻ nghiêng** (nền cho #5, dễ thấy nhất trong demo).
2. **#2 lật vé** + **#3 xé cuống vé**: gắn với khoảnh khắc mua vé xong.
3. **#4 góc nhìn từ ghế**: có giá trị sử dụng thật, không chỉ để đẹp; điểm nhấn khi thuyết trình.

Sau 3 bước này mới cân nhắc #6 hoặc #11.
