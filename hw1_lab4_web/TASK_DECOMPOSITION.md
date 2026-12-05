# HW1 — Task Decomposition

## Mục tiêu

Chuẩn bị và triển khai một ứng dụng full-stack tương tác dạng card-swipe deck cho trải nghiệm “Hẹn Hò Nhưng Không Yêu”. Phạm vi chỉ gồm deck thẻ, lựa chọn, điểm/tiến độ, undo, keyboard/pointer, API và MongoDB.

Không đưa Photo Gallery hoặc Fair-Play Tribunal vào bài này. Làm việc trong `hw1_lab4_web/`; không commit/push trong phạm vi công việc này.

## Trạng thái lúc khởi tạo

- Đã kiểm tra thư mục HW1: trống, chưa có mã nguồn mẫu hay file dự án.
- Đã kiểm tra Git root tại thư mục HW1 và thư mục cha `hw_lab4_web`: cả hai lệnh đều báo không nằm trong Git repository. Hiện chưa có Git root xác định trong hai vị trí đó.
- Tiếp tục bằng tài liệu chuẩn bị; không cần mã nguồn mẫu để bắt đầu.
- Không mở hoặc tìm PDF/PPT. Dùng đặc tả được cung cấp trong yêu cầu.

## Tiến độ hiện tại

- **Contract — hoàn tất:** Profile/Swipe, thứ tự deck, action/keyboard, điểm, undo LIFO, phiên lưu qua reload, API chính và endpoint bổ sung đã được chốt trong tài liệu này và `project-rules.md`.
- **Scaffold — hoàn tất:** đã tạo npm workspaces cho React 19 + Vite và Express + Mongoose 8; có entrypoint UI/API, Vite API proxy, health endpoint, `.env.example`, `.gitignore` và lệnh `dev`, `build`, `start`.
- **Build frontend — đạt:** `npm install` hoàn tất; `npm run build` tạo production bundle thành công trên Vite 6.4.6.
- **Deck frontend — hoàn tất:** app import/render `SwipeDeck.jsx`; deck hiển thị hồ sơ hiện tại, số còn lại, score từ history, action/undo. Trạng thái deck rỗng được tách khỏi trạng thái đã duyệt hết; dữ liệu runtime lấy từ API. Seed backend cung cấp bốn hồ sơ demo.
- **Client API integration — triển khai xong:** bỏ demoProfiles khỏi luồng frontend; tải `/api/profiles` + history theo session ID localStorage; swipe/undo chỉ cập nhật sau response; khóa thao tác trùng; lỗi mutation sẽ thử đồng bộ lại và khóa action tới khi sync.
- **Client tests — đạt:** 15 test `node:test` bao gồm deck, deck rỗng, input, session persistence helper, API routes/payload, khôi phục history và lỗi mạng.
- **Backend — triển khai xong:** Mongoose Profile/Swipe models, API chính và endpoint đọc history/undo, validation, xử lý lỗi, startup bắt buộc `MONGODB_URI`, và seed hồ sơ idempotent.
- **Backend API checks — đạt ở mức unit:** 9 test HTTP dùng model doubles qua, gồm response rỗng khi chưa seed; đây không phải kiểm thử MongoDB tích hợp.
- **MongoDB integration — chưa chạy:** chưa có `server/.env`, `mongod`/`mongosh` không có trong PATH và `127.0.0.1:27017` không trả lời. Chưa chạy seed hoặc xác minh lưu/đọc MongoDB thật.
- **Chưa xác minh:** luồng thật swipe nhiều thẻ → reload → undo hai lần → reload lại; cần MongoDB chạy và seed trước khi kiểm tra.
- **Giao diện:** review source ở breakpoint mobile `520px`, target điều khiển cao tối thiểu 44px và focus ring rõ; chưa chạy browser device emulation.

## Contract đã chốt

> Contract đã được chốt theo yêu cầu ngày 2026-12-05. Phần dưới đây là contract dùng để scaffold và triển khai; mọi thay đổi sau đó cần được ghi lại tại đây và trong `project-rules.md`.

### Mô hình phía client

- `Profile`: `{ id, name, age, bio, imageUrl, order }`. `id` là định danh ổn định từ MongoDB `_id`; `order` là số nguyên.
- `Swipe`: `{ id, sessionId, profileId, action, createdAt }`, trong đó `action` thuộc `left | right | up`.
- `DeckState`: profiles theo thứ tự deck, swipe history của session, loading/error. Index hiện tại là `history.length`; score được tính bằng `getScore(history)`, không lưu riêng trong state.
- Thứ tự deck cố định: `order ASC`, tie-break bằng `_id ASC`. Tiến độ là số swipe đang còn hiệu lực.
- Điểm: `right` = LIKE = `+10`; `left` và `up` mỗi action `−5`. `left` và `up` là tên action được chọn theo quyết định triển khai, không phải nhãn nghiệp vụ được suy ra từ đề bài.
- Phím: `ArrowLeft → left`, `ArrowRight → right`, `ArrowUp → up`, `Backspace → undo`.
- Undo theo LIFO: xóa swipe còn hiệu lực mới nhất của session, sau đó tính lại score và index từ lịch sử còn lại. Undo khi history rỗng là no-op.
- Một session ẩn danh dùng UUID lưu tại `localStorage`; UUID được gửi lên API để tiến độ tồn tại sau reload trên cùng browser.

### Hành vi

- Lựa chọn hợp lệ chỉ áp dụng một lần cho thẻ hiện tại và chuyển tới thẻ kế tiếp.
- Điểm/bộ đếm và tiến độ thay đổi nhất quán với lựa chọn.
- Undo chỉ đảo ngược lựa chọn gần nhất và khôi phục trạng thái trước lựa chọn đó; khi chưa có lịch sử, undo bị vô hiệu hóa.
- Không cho thao tác lựa chọn khi không có thẻ hiện tại hoặc đang trong trạng thái không hợp lệ.
- Khi deck hết thẻ, hiển thị trạng thái kết thúc và tổng kết; tránh truy cập ngoài phạm vi danh sách.
- Click/touch/pointer và các phím tắt đã nêu trong contract phải đi qua cùng một hàm xử lý lựa chọn.

### Contract API

API chính:

| Method/route | Request | Response |
| --- | --- | --- |
| `GET /api/profiles` | Không có body | `200 { profiles: Profile[] }`, sắp xếp `order ASC, _id ASC` |
| `POST /api/swipe` | `{ sessionId, profileId, action }` | `201 { swipe: Swipe, session: SessionState }` |

Endpoint bổ sung cho khôi phục phiên và undo bền vững:

| Method/route | Request | Response |
| --- | --- | --- |
| `GET /api/session/:sessionId` | Session ID trên path | `200 { session: SessionState }`; trả history đang hiệu lực theo thứ tự tạo |
| `POST /api/undo` | `{ sessionId }` | `200 { undone: Swipe or null, session: SessionState }`; xóa swipe cuối theo LIFO, trả `undone: null` nếu rỗng |

`SessionState` là `{ sessionId, swipes, progress, score, nextProfileId }`. Server tính score từ swipe history; client tải lại danh sách profile và `GET /api/session/:sessionId` để khôi phục index/score/history sau reload. Khi gửi swipe, server chỉ chấp nhận profile kế tiếp chưa swipe trong thứ tự deck và action hợp lệ. Undo là cập nhật lịch sử của chính session, không ghi một swipe ngược.

Lỗi chuẩn: `400` payload/action/session không hợp lệ; `404` profile không tìm thấy; `409` profile không phải profile kế tiếp hoặc xung đột session; `500` lỗi server; database unavailable trả `503`. JSON lỗi có dạng `{ error: { code, message } }` và không tiết lộ stack trace/connection string. `GET /api/profiles` trả danh sách rỗng nếu collection chưa seed.

### Contract dữ liệu MongoDB

- `profiles`: `_id`, `name`, `age`, `bio`, `imageUrl`, `order`; `order` được index để truy vấn theo thứ tự.
- `swipes`: `_id`, `sessionId`, `profileId`, `action`, `createdAt`; unique index `{ sessionId, profileId }`, index `{ sessionId, createdAt }`.
- `sessionId` là UUID do client tạo; không cần tài khoản hoặc dữ liệu nhận dạng cá nhân.
- Seed profile cần idempotent và giữ `order` ổn định.
- Không ghi connection string hoặc credential thật vào tài liệu/mã nguồn.

## Các mốc thực hiện

### 1. Contract

- Chốt state shape, lựa chọn/hướng swipe, quy tắc điểm và undo, phím tắt, hành vi hết deck.
- Chốt API request/response/error và schema MongoDB; ghi quyết định tại tài liệu dự án.
- Liệt kê ca kiểm thử hợp đồng logic trước khi viết logic.

**Trạng thái: hoàn tất.** Frontend/backend dùng chung contract và ví dụ payload; action names `left`/`up` được ghi rõ là quyết định triển khai.

### 2. Scaffold

- Khởi tạo frontend/backend và cấu trúc thư mục tối thiểu trong HW1.
- Thêm cấu hình môi trường mẫu không chứa bí mật, lệnh chạy và kiểm tra sức khỏe server.
- Chuẩn bị kết nối MongoDB có xử lý lỗi và seed card mẫu phù hợp contract.

**Trạng thái: hoàn tất ở mức scaffold.** Có npm scripts, entrypoint Vite/Express, health endpoint và cấu hình MongoDB mẫu; dependency cài được và frontend build thành công. Chưa kiểm tra runtime kết nối MongoDB vì chưa cấu hình instance.

### 3. Deck / điểm / undo

- Xây dựng reducer hoặc module logic độc lập cho trạng thái deck.
- Theo **Contract → Fail Test → Implement → Refactor**: kiểm thử lựa chọn, cập nhật bộ đếm/tiến độ, undo, ranh giới đầu/cuối deck và lựa chọn không hợp lệ.
- Tạo giao diện deck cơ bản với trạng thái tải, lỗi, rỗng, đang chơi và kết thúc.

**Trạng thái: hoàn tất.** Logic thuần được tách khỏi React; điểm được tính bằng `reduce` từ history, không lưu score trong state. Năm test deck qua, gồm undo LIFO sau khi deck hết và deck rỗng.

### 4. Keyboard / pointer

- Thêm thao tác bằng pointer/touch và bàn phím theo mapping đã chốt.
- Nối mọi phương thức điều khiển vào cùng action của logic deck.
- Có trạng thái focus/disabled rõ ràng và không kích hoạt lặp ngoài ý muốn khi animation đang chạy.

**Trạng thái: hoàn tất cho frontend local.** Keyboard listener nằm trong vùng deck focusable; repeat và vùng nhập liệu bị bỏ qua, `preventDefault` chỉ xảy ra khi dispatch hợp lệ. Chuột/cảm ứng/bút dùng Pointer Events; ngang cần `dx > 50` hoặc `< -50`, đúng 50 px không swipe; cancel không dispatch. Gesture kéo lên trên 50 px là quy ước bổ sung của bài làm. Nút, keyboard và pointer dùng chung `dispatchDeckAction`; card không có click handler nên không phát sinh action thứ hai sau drag. Focus ring và hướng dẫn phím hiển thị trong giao diện.

### 5. API / MongoDB

- Triển khai endpoint theo contract, validation đầu vào và phản hồi lỗi nhất quán.
- Lưu/đọc card và lựa chọn cần thiết qua MongoDB; thêm seed lặp lại an toàn.
- Kiểm thử repository/API độc lập với UI và xử lý database unavailable.

**Trạng thái: backend/API hoàn tất; MongoDB integration chưa chạy do MongoDB chưa sẵn sàng trong môi trường.** Models, routes, validation, sanitized error handler, required-URI startup và seed idempotent đã triển khai. 9 HTTP unit tests với model doubles qua; chưa tuyên bố đã lưu/đọc trên MongoDB thật.

### 6. Tích hợp

- Kết nối giao diện với API, xử lý loading/error/retry và đồng bộ bộ đếm theo contract.
- Kiểm tra luồng đầy đủ: tải deck → chọn → cập nhật điểm/tiến độ → undo → tiếp tục → kết thúc.
- Xác nhận backend và frontend không cùng áp dụng một lựa chọn hai lần.

**Trạng thái: frontend/API đã nối theo contract; kiểm thử end-to-end MongoDB chưa chạy.** Client tải lịch sử phiên khi mở, gửi mutation lên API trước khi cập nhật UI, và có retry/sync khi lỗi. Còn cần MongoDB để xác minh luồng swipe nhiều thẻ → reload → undo hai lần → reload lại trên dữ liệu bền vững.

### 7. Kiểm thử và hồ sơ nộp

- Chạy kiểm thử logic, API và tích hợp; kiểm tra thủ công keyboard/pointer trên giao diện.
- Kiểm tra màn hình desktop/mobile cơ bản, trạng thái rỗng/lỗi/kết thúc và console/server log.
- Hoàn thiện README/hồ sơ nộp: mô tả, stack, thiết lập môi trường, cách seed/chạy, API, kiểm thử và giới hạn đã biết.
- Xác minh phạm vi chỉ là Card-Swipe Deck, không có nội dung của hai bài khác.

**Đã chạy:** `npm run build` thành công; `npm test` chạy 15 client tests và 9 backend API unit tests, tất cả qua. Có kiểm tra trạng thái rỗng/API lỗi; focus scope, focus ring và CSS breakpoint mobile đã được rà từ source.

**Chưa chạy:** luồng MongoDB thật swipe → reload → undo hai lần → reload; browser/device emulation để kiểm tra focus và giao diện mobile. Model-double tests không được tính là tích hợp.

## Bộ kiểm thử logic tối thiểu

1. Chọn action xử lý đúng một thẻ và deck được sắp theo `order`, rồi theo `id` ổn định. **Đã kiểm thử.**
2. History tính điểm bằng `reduce`: right +10, left/up −5, tổng ban đầu 0. **Đã kiểm thử.**
3. Undo liên tiếp loại bỏ action mới nhất và trả đúng thẻ đó về đầu phần chưa xử lý. **Đã kiểm thử, kể cả trạng thái deck đã hết.**
4. Undo khi history rỗng là no-op. **Đã kiểm thử bằng deck rỗng.** Action swipe không hợp lệ chưa có test riêng.
5. Keyboard/pointer/nút gọi cùng dispatcher; key repeat, vùng nhập, preventDefault, ngưỡng `±50px` và cancel được kiểm tra bằng test helper. Keyboard scope được đặt trên vùng deck focusable; chưa có kiểm thử trình duyệt tự động.
6. API client báo lỗi mạng/API an toàn để UI giữ state đã xác nhận và cho phép đồng bộ lại. **Đã kiểm thử helper; chưa kiểm thử render trên browser.**
7. Swipe/undo lưu bền vững sau reload và đúng qua hai lần undo. **Chưa chạy: cần MongoDB thật.**
