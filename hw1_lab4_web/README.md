# HW1 — Hẹn Hò Nhưng Không Yêu

Ứng dụng card-swipe deck gồm React 19 + Vite và API Express + Mongoose 8. Profile và lịch sử swipe được lưu bằng MongoDB; điểm được tính từ lịch sử action của phiên.

## Yêu cầu

- Windows PowerShell
- Node.js 20 trở lên và npm
- MongoDB đang chạy tại URI trong `server/.env` (local hoặc remote)

## Cài đặt và cấu hình

Mở PowerShell tại `D:\PhuThanh\Code\hw_lab4_web\hw1_lab4_web`:

```powershell
npm install
Copy-Item .env.example server/.env
notepad server/.env
```

Trong `server/.env`, đặt `MONGODB_URI` trỏ tới MongoDB đang chạy. Mẫu mặc định là `mongodb://127.0.0.1:27017/hw1_card_swipe`. File `.env` thật bị `.gitignore` loại khỏi Git; chỉ commit `.env.example`.

## Seed và chạy

Khởi động MongoDB trước, rồi seed bốn hồ sơ demo. Seed dùng ID cố định và upsert, có thể chạy lại mà không xóa dữ liệu:

```powershell
npm run seed --workspace server
```

Chạy frontend và backend cùng lúc:

```powershell
npm run dev
```

Hoặc chạy riêng trong hai cửa sổ PowerShell:

```powershell
npm run dev --workspace server
```

```powershell
npm run dev --workspace client
```

Vite mở tại `http://localhost:5173` và proxy `/api` tới Express tại `http://localhost:3001`. Backend yêu cầu `MONGODB_URI`; nếu biến thiếu hoặc MongoDB không kết nối được, server báo lỗi và không khởi động.

Production build frontend:

```powershell
npm run build
```

Chạy API ngoài watch mode:

```powershell
npm start
```

## Kiểm thử

Chạy toàn bộ test client và backend:

```powershell
npm test
```

Chạy riêng từng workspace:

```powershell
npm test --workspace client
npm test --workspace server
```

Backend API tests dùng model doubles để kiểm tra HTTP contract; chúng không thay thế integration test với MongoDB thật. Bài kiểm tra reload sau swipe và undo cần MongoDB đã seed.

## API

- `GET /api/profiles` — danh sách profile theo `order`, rồi `_id`.
- `POST /api/swipe` — lưu `{ sessionId, profileId, action }`.
- `GET /api/session/:sessionId` — đọc lịch sử và trạng thái phiên.
- `POST /api/undo` — xóa action cuối theo LIFO.
- `GET /api/health` — trạng thái API/database.

Contract đầy đủ nằm trong `TASK_DECOMPOSITION.md`; quy tắc làm việc nằm trong `project-rules.md`.
