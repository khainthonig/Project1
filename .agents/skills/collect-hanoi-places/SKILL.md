---
name: collect-hanoi-places
description: >-
  Quy trình tìm kiếm thông tin địa điểm (quán cà phê, quán ăn, vui chơi) tại Hà Nội
  trực tiếp trên Google Maps, tải ảnh không gian & ảnh menu HD (=s1200) lên Cloudinary
  và lưu vào PostgreSQL ở trạng thái PENDING (Chờ duyệt) cho hệ thống Gặp tý không.
---

# Skill: Thu thập & Đẩy địa điểm Hà Nội lên hệ thống (Chờ duyệt)

Sử dụng quy trình này khi người dùng yêu cầu tìm thêm địa điểm (theo khu vực/phường hoặc theo món/loại hình) để bổ sung vào hệ thống **Gặp tý không**.

---

## 1. Chuẩn bị & Nguyên tắc vận hành

1. **Chống trùng lặp:**
   - Trước khi tìm, truy vấn nhanh danh sách `name` / `slug` hiện có trong DB (bao gồm cả `APPROVED` và `PENDING`) để truyền vào danh sách loại trừ cho subagent.
2. **Chuẩn hóa phường/xã (`district`):**
   - Bắt buộc đối chiếu chính xác tên phường/xã với danh sách `HANOI_WARDS` trong [hanoiWards.ts](file:///d:/Linhtinh/Project1/client/src/data/hanoiWards.ts) (ví dụ: `"Phường Cầu Giấy"`, `"Phường Nghĩa Đô"`, `"Phường Hoàng Liệt"`, `"Phường Văn Miếu - Quốc Tử Giám"`).
3. **Chia batch & Không đụng độ trình duyệt:**
   - Với yêu cầu nhiều quán (ví dụ 10 quán), chia thành từng **batch 5 quán**.
   - **Chỉ chạy 1 `browser` subagent tại một thời điểm** (vì các browser subagent dùng chung cửa sổ Chrome DevTools).
   - **Tuyệt đối KHÔNG gọi `chrome_devtools/evaluate_script`:** Để không làm gián đoạn hoặc hiện popup xác nhận cho người dùng, subagent `browser` chỉ dùng các thao tác chuẩn (`navigate_page`, `click`, `take_snapshot`, `list_pages`, `list_network_requests` để lấy URL ảnh `lh3.googleusercontent.com` rồi đổi hậu tố thành `=s1200`).
   - Tối ưu thời gian bằng cách: trong khi chạy script Node upload Batch 1, đồng thời kích hoạt `browser` subagent đi thu thập Batch 2.

---

## 2. Thu thập dữ liệu trên Google Maps (`browser` subagent)

Giao việc cho subagent `browser` tìm trực tiếp trên `https://www.google.com/maps` với các tiêu chí bắt buộc cho **mỗi địa điểm**:

1. **Trạng thái hoạt động:** Đang hoạt động tại Hà Nội (không lấy quán `"Đóng cửa vĩnh viễn"` / `"Permanently closed"`). Không cần lọc theo số sao tối thiểu trừ khi người dùng yêu cầu.
2. **Thông tin cơ bản:**
   - Tên quán chính xác, loại hình (`CAFE`, `FOOD`, hoặc `ENTERTAINMENT`), địa chỉ đầy đủ tại Hà Nội.
   - Giờ mở cửa (`openTime` – `closeTime`):
     - Nếu quán mở 2 ca (VD `10:30–14:00, 17:30–22:00`), đặt `openTime: '10:30'`, `closeTime: '22:00'` và ghi rõ 2 khung giờ trong `description`.
     - Nếu quán mở 24/7, đặt `00:00` – `23:59` và gắn thêm tag `24h`.
   - Tọa độ chính xác từ URL Google Maps (`!3d<latitude>!4d<longitude>`).
   - Số điện thoại (`phone`) & khoảng giá (`priceMin`, `priceMax`) nếu Google Maps có hiển thị.
3. **Hình ảnh chuẩn HD (`=s1200`):**
   - **3 ảnh không gian (`images`):** Lấy từ tab *Bầu không khí* / *Không gian* (hoặc ảnh ngoại thất/không gian ăn uống rõ nét nếu tab Bầu không khí ít ảnh). Đổi hậu tố URL `lh3.googleusercontent.com` thành `=s1200`.
   - **2–3 ảnh menu thật (`menuImages`):** Lấy từ tab *Thực đơn* / *Menu* — phải là ảnh **tờ menu / bảng giá in thật**, rõ nét (`=s1200`), không lấy ảnh đồ ăn minh họa hay ảnh mờ. **Bỏ qua quán nếu có ít hơn 2 ảnh menu thật.**
4. **Review thực tế:** Lấy 2–3 trích dẫn review nổi bật trên Google Maps để tổng hợp thành đoạn `description` tiếng Việt tự nhiên, đầy đủ thông tin (vị trí, không gian, món nổi bật, chỗ để xe/ổ cắm nếu có).

---

## 3. Script Node upload Cloudinary & Lưu DB `PENDING`

Tạo file script `.cjs` (trong thư mục scratch của conversation, không commit rác vào repo) với cấu trúc chuẩn:

1. **Khởi tạo môi trường:**
   - Nạp `.env` từ `d:/Linhtinh/Project1/server/.env`.
   - Import `PrismaClient` và `cloudinary` v2 trực tiếp từ `d:/Linhtinh/Project1/server/node_modules/...`.
2. **Upload ảnh lên Cloudinary (`hanoi-vibes/places`):**
   - Tải từng URL `=s1200` bằng `fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(15000) })`.
   - Kiểm tra `buf.byteLength >= 2000` để tránh ảnh lỗi/rỗng.
   - Upload qua `cloudinary.uploader.upload_stream` với `folder: 'hanoi-vibes/places'`, `resource_type: 'image'`, `transformation: [{ quality: 'auto', fetch_format: 'auto' }]`.
3. **Chuẩn hóa Tag & Lưu Prisma:**
   - Chuyển tên tag sang `slug` bằng `toSlug` (`normalize('NFD')`, bỏ dấu, `đ -> d`, lowercase).
   - `prisma.tag.upsert` theo `slug` rồi nối vào `Place`.
   - Kiểm tra trùng `slug` (`prisma.place.findUnique({ where: { slug } })`) trước khi tạo.
   - Gọi `prisma.place.create` với:
     - `status: 'PENDING'`
     - `createdById: null`
     - `images` (URL Cloudinary không gian), `menuImages` (URL Cloudinary menu)
     - `branches.create`: tạo 1 bản ghi `'Cơ sở chính'` (`sortOrder: 0`) cùng tọa độ, địa chỉ, giờ mở cửa và SĐT.

---

## 4. Chạy script & Báo cáo kết quả

1. Chạy `node "<đường-dẫn-script>.cjs"` qua `run_command` (nên đặt `NotificationTimeoutSeconds: 90`).
2. Sau khi script thoát với mã `0`, tổng hợp danh sách các quán đã tạo (chỉ nêu đúng tên quán, địa chỉ, phường, giờ mở cửa, SĐT và số lượng ảnh `space` / `menu` thực tế in ra từ stdout).
3. Nhắc người dùng vào **Admin → Chờ duyệt** (`http://localhost:5173/admin`) để kiểm tra và duyệt hiển thị lên trang chủ.
