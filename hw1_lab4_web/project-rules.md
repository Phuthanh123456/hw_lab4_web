# HW1 Project Rules

## Phạm vi

- HW1 là **Full-Stack Interactive Card-Swipe Deck** với tên trải nghiệm “Hẹn Hò Nhưng Không Yêu”.
- Chỉ xây dựng deck thẻ, lựa chọn bằng swipe, tiến độ/điểm, undo, điều khiển bàn phím và pointer, cùng backend API và MongoDB phục vụ trải nghiệm đó.
- Không đưa Photo Gallery hoặc Fair-Play Tribunal vào HW1.
- Thư mục làm việc duy nhất của bài là `hw1_lab4_web/`. Không sửa file ngoài thư mục này khi thực hiện HW1.
- Không dùng PDF/PPT làm nguồn triển khai. Đặc tả được dùng là yêu cầu trong phiên làm việc và các contract được ghi trong tài liệu dự án.

## Quy tắc thay đổi

- Trước khi viết mã, đọc `TASK_DECOMPOSITION.md` và các contract trong repository. Nếu repository bắt đầu trống, tạo scaffold trong thư mục HW1 rồi ghi lại quyết định cần thiết tại đây.
- Không thay đổi hành vi hoặc schema đã có trong contract một cách âm thầm. Cập nhật tài liệu trước hoặc cùng thay đổi mã.
- Giữ phần trình bày, trạng thái deck và truy cập API tách biệt vừa đủ để có thể kiểm thử logic chính mà không cần trình duyệt hay MongoDB.
- Không thêm thư viện, dịch vụ ngoài, hoặc chức năng ngoài phạm vi nếu chưa có lý do rõ ràng trong yêu cầu.
- Không commit hoặc push trừ khi được yêu cầu riêng.

## Contract và luồng dữ liệu

- Frontend là nguồn điều khiển tương tác của phiên hiện tại; backend lưu/đọc dữ liệu deck và các lựa chọn đã ghi nhận theo contract API.
- Một thẻ có định danh ổn định và nội dung hiển thị. Không dùng vị trí mảng làm định danh lưu trữ.
- Mỗi lựa chọn hợp lệ gắn với một thẻ và một hướng/giá trị lựa chọn; lựa chọn mới cập nhật lịch sử, tiến độ và bộ đếm điểm theo cùng một quy tắc.
- Undo hoàn tác đúng lựa chọn gần nhất, đưa deck và bộ đếm về trạng thái tương ứng; không được tạo lựa chọn ngược mới.
- Trạng thái rỗng, đang tải, lỗi API, deck hết thẻ và không thể undo phải được biểu diễn rõ ràng trên giao diện.
- Contract API cần ghi rõ payload, response, mã lỗi và cách phân trang/thứ tự deck (nếu có) trước khi frontend và backend được tích hợp.
- MongoDB chỉ là nơi lưu dữ liệu bền vững. Quy tắc tính điểm và undo phải kiểm thử được ở tầng logic, không phụ thuộc truy vấn database.

### Contract đã chốt cho HW1

- `Profile`: MongoDB document gồm `_id`, `name`, `age`, `bio`, `imageUrl`, `order`; API serialize `_id` thành `id`. `order` là số nguyên dùng để sắp xếp deck tăng dần, `_id` tăng dần làm tie-breaker.
- `Swipe`: MongoDB document gồm `_id`, `sessionId`, `profileId`, `action`, `createdAt`. `action` nhận `left`, `right` hoặc `up`; mỗi session có tối đa một swipe còn hiệu lực trên một profile.
- Thứ tự deck được cố định bởi `(order ASC, _id ASC)`. Các swipe được phát lại theo thứ tự tạo; tiến độ là số swipe còn hiệu lực trong session.
- Action names `left` và `up` là quyết định triển khai: `left` thường biểu thị pass, `up` biểu thị skip/neutral; cả hai đều tính −5 theo contract bài này. `right` biểu thị LIKE và tính +10.
- Phím tắt: `ArrowLeft → left`, `ArrowRight → right`, `ArrowUp → up`, `Backspace → undo`. Chặn hành vi mặc định của trình duyệt khi phím tạo được action hợp lệ.
- Keyboard chỉ chạy khi focus ở bên trong vùng deck; bỏ qua `event.repeat` và input/textarea/select/contenteditable. Chỉ gọi `preventDefault()` nếu thao tác hợp lệ được dispatch.
- Pointer dùng chung Pointer Events cho chuột, cảm ứng và bút. Swipe ngang: `dx > 50` là `right`, `dx < -50` là `left`; độ lớn đúng 50 px hoặc thấp hơn không kích hoạt swipe ngang. `pointercancel` chỉ reset drag, không tạo action.
- Quy ước bổ sung của bài làm: kéo lên `dy < -50` và độ dịch dọc lớn hơn độ dịch ngang là action `up`; kiểm tra ngang được ưu tiên trước. Kéo từ thẻ không có click handler để swipe pointer không bị lặp action qua click.
- Nút, keyboard và pointer phải gọi chung hàm dispatch action của deck.
- Điểm phiên được tính lại từ lịch sử: `right` cộng 10; `left` và `up` mỗi action trừ 5. Undo xóa swipe còn hiệu lực mới nhất theo LIFO và tính lại điểm/tiến độ từ lịch sử còn lại.
- Frontend chỉ cập nhật sau khi mutation được xác nhận từ API; khóa input khi request đang chờ. Khi mutation lỗi, giữ state đã xác nhận và cho phép đồng bộ lại.
- Trạng thái chưa có profile phải khác với trạng thái đã duyệt hết deck; nút thao tác bị vô hiệu hóa ở cả hai trạng thái.
- Client tạo một UUID `sessionId` lần đầu, lưu trong `localStorage`, gửi cùng mọi request ghi/đọc phiên. Khi reload, client tải profiles rồi tải lịch sử session để dựng lại index, điểm và lịch sử undo.
- API chính: `GET /api/profiles` và `POST /api/swipe`. Endpoint lịch sử và undo là endpoint bổ sung, phải được liệt kê riêng trong contract API.
- Lựa chọn được lưu ở backend trước khi client áp dụng vào state; lỗi ghi không được làm tiến độ client tăng giả.
- Score phía client/backend đều được suy ra bằng `reduce` trên swipe history; không giữ một score có thể lệch trong state riêng.

## Quy trình cho logic chính

Áp dụng **Contract → Fail Test → Implement → Refactor** cho logic deck, điểm/tiến độ và undo:

1. **Contract:** ghi rõ input, output, invariant, trường hợp biên và hành vi lỗi.
2. **Fail Test:** viết các kiểm thử hợp đồng trước và xác nhận chúng thất bại vì logic chưa có (hoặc xác nhận thiếu hành vi cần thiết).
3. **Implement:** thêm phần mã tối thiểu để các kiểm thử hợp đồng qua.
4. **Refactor:** cải thiện cấu trúc mà vẫn giữ nguyên contract; chạy lại các kiểm thử bị ảnh hưởng.

Không coi thao tác swipe animation là bằng chứng logic đã đúng. Kiểm thử trạng thái và kết quả độc lập với hiệu ứng giao diện.

## Chất lượng và bàn giao

- Mỗi mốc trong `TASK_DECOMPOSITION.md` có đầu ra kiểm tra được trước khi chuyển tiếp.
- Bảo đảm điều khiển bàn phím và pointer cùng gọi chung một hành động lựa chọn, tránh hai luồng cập nhật state khác nhau.
- Ghi lệnh cài đặt/chạy, cấu hình môi trường cần thiết và cách khởi động MongoDB trong hồ sơ nộp; không ghi bí mật vào repository.
- Chỉ commit `.env.example`; `.env` thật phải bị ignore. Test dùng model doubles không được báo cáo thay cho MongoDB integration.
- Trước khi kết thúc, kiểm tra luồng chính từ mở deck đến lựa chọn, undo, hết thẻ và lỗi backend; ghi kết quả kiểm thử và các giới hạn còn lại.
