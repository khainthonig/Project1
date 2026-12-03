# Kế Hoạch Xây Dựng Website Khám Phá Địa Điểm Vui Chơi, Ăn Uống & Cà Phê Hà Nội

## 1. Tổng quan dự án
- **Mục tiêu**: Xây dựng nền tảng web hiện đại giúp người dùng tìm kiếm, lọc và đánh giá các địa điểm ăn uống, quán cà phê, khu vui chơi giải trí tại Hà Nội theo quận, nhu cầu và ngân sách.
- **Định hướng UI/UX (Yêu cầu bắt buộc)**:
  - **Giao diện hiện đại & thu hút người dùng**: Thiết kế theo phong cách editorial/lifestyle (tương tự Airbnb, Notion, Foody hiện đại), bố cục thoáng, hình ảnh lớn sắc nét làm điểm nhấn, typography rõ ràng, bảng màu hài hòa mang vibe Hà Nội (ví dụ: tông ấm cà phê kết hợp nền sáng sạch sẽ, hỗ trợ **Dark Mode**).
  - **Trải nghiệm mượt mà**: Hiệu ứng hover tinh tế, chuyển cảnh mượt, skeleton loading khi tải dữ liệu, micro-interactions khi thả tim/lưu địa điểm.
  - **Responsive**: Tối ưu hiển thị đẹp trên cả desktop, tablet và mobile (Mobile-first).

---

## 2. Công nghệ sử dụng (Tech Stack)

### Frontend
- **Framework**: ReactJS (khởi tạo với **Vite** + **TypeScript** để build nhanh và chặt chẽ kiểu dữ liệu).
- **Styling**: **Tailwind CSS** + thư viện UI hiện đại (như `shadcn/ui` hoặc `lucide-react` cho icon).
- **Routing & State**: `react-router-dom`, `@tanstack/react-query` (quản lý cache/fetch API mượt mà).
- **Bản đồ**: `leaflet` (`react-leaflet`) với OpenStreetMap (miễn phí hoàn toàn, không cần thẻ tín dụng như Google Maps API).

### Backend
- **Runtime & Framework**: **Node.js** + **Express.js** (hoặc Fastify) + **TypeScript**.
- **Xác thực (Auth)**: JWT (Access/Refresh Token) + `bcryptjs` mã hóa mật khẩu.
- **Validation**: `zod` để kiểm tra dữ liệu đầu vào.

### Database & Lưu trữ (Gói Free tốt nhất hiện tại)
Dưới đây là so sánh nhanh các lựa chọn miễn phí phù hợp với dự án:

| Dịch vụ | Loại DB | Gói Free nổi bật | Đánh giá |
| :--- | :--- | :--- | :--- |
| **Supabase** *(Đã chốt)* | **PostgreSQL** | 500MB DB, 1GB Storage lưu ảnh, 5GB bandwidth/tháng | Tích hợp cả DB PostgreSQL lẫn Storage lưu ảnh trên cùng 1 nền tảng. *(Lưu ý: project free tự pause nếu 7 ngày không có truy cập).* |
| **Neon.tech** | **PostgreSQL** | 1GB / project (tổng 20GB), 100 CU-hours/tháng | Không bị pause sau 7 ngày, tốc độ nhanh, hỗ trợ tách branch DB. |
| **Firebase (Firestore)** | **NoSQL** | 1GB lưu trữ, 50.000 lượt đọc/ngày | Dễ bắt đầu nếu thích NoSQL & realtime, nhưng query lọc nhiều tiêu chí kém linh hoạt hơn SQL. |
| **MongoDB Atlas** | **NoSQL** | 512MB DB (M0 Free Tier) | Phổ biến với Node.js, linh hoạt schema. |

> **Chốt cho dự án (100% Free, không cần thẻ tín dụng)**:
> - **Database**: **PostgreSQL trên Supabase** (500MB DB) kết hợp **Prisma ORM** ở Node.js.
> - **Lưu trữ ảnh**: **Cloudinary** (25 credits/tháng, giới hạn mềm an toàn, tự động nén & resize ảnh tối ưu tốc độ tải web).

---

## 3. Cấu trúc thư mục dự kiến

```text
Project1/
├── client/                 # Frontend ReactJS (Vite + TS + Tailwind)
│   ├── src/
│   │   ├── components/     # UI components dùng chung (Navbar, PlaceCard, FilterBar, Map...)
│   │   ├── pages/          # Home, Explore, PlaceDetail, Favorites, Login/Register, Admin
│   │   ├── hooks/          # Custom hooks (useAuth, usePlaces...)
│   │   ├── services/       # Gọi API backend (axios/fetch)
│   │   └── types/          # TypeScript interfaces
│   └── package.json
│
├── server/                 # Backend Node.js (Express + TS + Prisma)
│   ├── prisma/
│   │   ├── schema.prisma   # Định nghĩa bảng dữ liệu
│   │   └── seed.ts         # Dữ liệu mẫu các địa điểm nổi tiếng ở Hà Nội
│   ├── src/
│   │   ├── routes/         # auth, places, reviews, favorites, admin
│   │   ├── controllers/    # Xử lý logic request/response
│   │   ├── middlewares/    # Auth guard, error handler, upload
│   │   └── index.ts        # Entry point của server
│   └── package.json
│
└── plan.md
```

---

## 4. Thiết kế Cơ sở dữ liệu (PostgreSQL + Prisma)

1. **`User`**:
   - `id`, `name`, `email` (unique), `passwordHash`, `avatarUrl`, `role` (`USER` | `ADMIN`), `createdAt`
2. **`Place`** (Địa điểm):
   - `id`, `name`, `slug` (unique), `description`
   - `category`: `CAFE` | `FOOD` | `ENTERTAINMENT`
   - `district`: Quận tại Hà Nội (Hoàn Kiếm, Tây Hồ, Ba Đình, Đống Đa, Cầu Giấy, Hai Bà Trưng, Thanh Xuân, Hà Đông...)
   - `address`, `latitude`, `longitude`
   - `priceMin`, `priceMax` (khoảng giá tham khảo, VD: 35.000đ - 80.000đ)
   - `openTime`, `closeTime`
   - `images` (mảng URL ảnh), `avgRating`, `reviewCount`, `createdAt`
3. **`Tag` & `PlaceTag`** (Nhãn nhu cầu):
   - Ví dụ: `Ngồi làm việc`, `View hồ Tây`, `Mở khuya`, `Yên tĩnh`, `Sống ảo`, `Ăn vặt`, `Hẹn hò`, `Phố cổ`...
4. **`Review`** (Đánh giá):
   - `id`, `userId`, `placeId`, `rating` (1-5), `comment`, `images`, `createdAt`
5. **`Favorite`** (Danh sách yêu thích):
   - `userId`, `placeId`, `createdAt`

---

## 5. Các tính năng chính

### Phía người dùng (Public & Member)
- **Trang chủ**: Thanh tìm kiếm nhanh, bộ sưu tập gợi ý (VD: *Top quán cà phê chạy deadline Tây Hồ*, *Ăn đêm phố cổ*), địa điểm nổi bật.
- **Trang Khám phá (`/explore`)**:
  - Lọc theo **Loại hình** (Cà phê / Ăn uống / Vui chơi).
  - Lọc theo **Quận** ở Hà Nội.
  - Lọc theo **Khoảng giá**, **Tag nhu cầu**, **Đang mở cửa**.
  - Sắp xếp theo: Nổi bật, Đánh giá cao nhất, Mới nhất.
  - Chế độ xem **Danh sách** hoặc **Bản đồ** (Map view).
- **Trang Chi tiết địa điểm (`/places/:slug`)**:
  - Bộ ảnh địa điểm, giờ mở cửa, mức giá, địa chỉ + bản đồ ghim vị trí.
  - Nút lưu vào **Yêu thích**.
  - Xem danh sách đánh giá & gửi đánh giá mới (khi đã đăng nhập).
- **Trang Cá nhân (`/profile`)**: Quản lý danh sách địa điểm đã lưu và các bài đánh giá của bản thân.

### Phía quản trị (Admin Dashboard)
- Thêm / sửa / xóa địa điểm, gắn tag.
- Quản lý ảnh địa điểm và kiểm duyệt bình luận/đánh giá.

---

## 6. Thiết kế API Endpoints chính

- **Auth**:
  - `POST /api/auth/register` — Đăng ký tài khoản
  - `POST /api/auth/login` — Đăng nhập (trả về JWT)
  - `GET /api/auth/me` — Lấy thông tin user hiện tại
- **Places**:
  - `GET /api/places` — Lấy danh sách địa điểm (hỗ trợ query: `q`, `category`, `district`, `tag`, `minPrice`, `maxPrice`, `sort`, `page`, `limit`)
  - `GET /api/places/:slug` — Lấy chi tiết 1 địa điểm + reviews
  - `POST /api/places` — *(Admin)* Tạo địa điểm mới
  - `PATCH /api/places/:id` — *(Admin)* Cập nhật địa điểm
  - `DELETE /api/places/:id` — *(Admin)* Xóa địa điểm
- **Reviews & Favorites**:
  - `POST /api/places/:id/reviews` — *(Auth)* Gửi đánh giá
  - `DELETE /api/reviews/:id` — *(Auth/Admin)* Xóa đánh giá
  - `GET /api/favorites` — *(Auth)* Danh sách địa điểm yêu thích
  - `POST /api/favorites/:placeId` — *(Auth)* Thêm/bỏ yêu thích (toggle)

---

## 7. Lộ trình thực hiện (Roadmap)

- **Giai đoạn 1: Khởi tạo dự án & Kết nối DB**
  - Tạo cấu trúc `client/` (Vite + React + TS + Tailwind) và `server/` (Node + Express + TS + Prisma).
  - Kết nối PostgreSQL free trên **Supabase** và chạy migration ban đầu.
  - Viết script `seed.ts` tạo sẵn ~15–20 địa điểm thật/mẫu đặc trưng ở Hà Nội để test.
- **Giai đoạn 2: Xây dựng Backend API**
  - Hoàn thiện Auth (JWT), CRUD Places, bộ lọc tìm kiếm phân trang, Reviews & Favorites.
- **Giai đoạn 3: Xây dựng Frontend UI/UX**
  - Thiết kế giao diện hiện đại (Home, Explore + Filter + Map, Place Detail, Auth, Profile).
  - Kết nối API bằng React Query.
- **Giai đoạn 4: Hoàn thiện & Triển khai (Deploy miễn phí)**
  - Thêm trang Admin quản lý địa điểm và tích hợp upload ảnh lên **Cloudinary**.
  - Deploy Frontend lên **Vercel** (free), Backend lên **Render** hoặc **Fly.io** (free), Database trên **Supabase** (free), Ảnh trên **Cloudinary** (free).
