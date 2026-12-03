# Gặp tý không — Khám phá ăn uống, cà phê & vui chơi Hà Nội

Nền tảng web full-stack giúp người dùng tìm kiếm, lọc theo **126 phường/xã mới của Hà Nội**, xem bản đồ tương tác, định vị gợi ý quán gần vị trí hiện tại, lưu yêu thích và đánh giá địa điểm.

## Công nghệ sử dụng

- **Frontend (`client/`)**: React, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query, Leaflet (Esri Street & Satellite).
- **Backend (`server/`)**: Node.js, Express, TypeScript, Prisma ORM, JWT, Zod, Multer.
- **Database & Dịch vụ**:
  - **PostgreSQL** (Supabase)
  - **Cloudinary** (Lưu trữ & tối ưu ảnh)
  - **Gemini API** (Tự động bóc tách thông tin quán từ caption Facebook / TikTok / Threads trong trang Admin)

---

## Hướng dẫn cài đặt & chạy ở máy local

### 1. Clone dự án
```bash
git clone <url-repository>
cd Project1
```

### 2. Cài đặt Backend (`server/`)
```bash
cd server
npm install
```

Tạo file `server/.env` từ mẫu `server/.env.example`:
- Điền `DATABASE_URL` (Transaction pooler, port `6543`, có `?pgbouncer=true`) và `DIRECT_URL` (Session pooler, port `5432`) từ Supabase.
- Điền `JWT_SECRET` (chuỗi bí mật ngẫu nhiên).
- *(Tùy chọn)* Điền `CLOUDINARY_*` để bật upload ảnh và `GEMINI_API_KEY` để bật AI bóc tách caption.

Chạy migration và tạo tài khoản Admin mặc định:
```bash
npx prisma generate
npx prisma migrate dev
npm run prisma:seed
npm run dev
```
Backend sẽ chạy tại `http://localhost:4000`.

### 3. Cài đặt Frontend (`client/`)
Mở terminal mới:
```bash
cd client
npm install
```

Tạo file `client/.env` từ mẫu `client/.env.example` (mặc định `VITE_API_URL=http://localhost:4000/api`), sau đó chạy:
```bash
npm run dev
```
Truy cập web tại `http://localhost:5173`.

---

## Tài khoản Admin mặc định (từ `prisma/seed.ts`)
- **Email**: `Admin@gaptykhong.vn`
- **Mật khẩu**: `Thekhai02!`

*(Bạn có thể thay đổi bằng `ADMIN_EMAIL` và `ADMIN_PASSWORD` trong `server/.env` trước khi chạy `npm run prisma:seed`, hoặc đổi trực tiếp trong database).*

---

## Triển khai miễn phí (Deploy)
- **Frontend (`client/`)**: Deploy lên **Vercel** (Root Directory: `client`, biến môi trường `VITE_API_URL=https://<backend-domain>/api`, đã có sẵn `client/vercel.json`).
- **Backend (`server/`)**: Deploy lên **Render.com** (Root Directory: `server`, Build: `npm install && npx prisma generate && npm run build`, Start: `npm start`, nhớ cập nhật `CLIENT_URL` thành domain Vercel).
