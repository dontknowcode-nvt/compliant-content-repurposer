# Cách hoạt động

Hệ thống chuyển một bài viết trên website thành bài Facebook và Pinterest, kiểm tuân thủ hai lớp, để người có thẩm quyền duyệt rồi robot đăng đúng giờ. Mục tiêu: nhanh hơn viết tay, nhưng **không để AI thêm công dụng hay lời hứa nào mà bài gốc không có**, và luôn có vết ghi ai đã duyệt gì.

![Sơ đồ quy trình](images/workflow.png)

## 1. Các bước

| # | Bước | Ai làm | Điểm chặn |
|---|---|---|---|
| 1 | Lấy bài nguồn: bài mẫu có sẵn, hoặc RSS và API WordPress của website bạn; làm mới tối đa mỗi giờ | Hệ thống | |
| 2 | Soạn 3 phiên bản: bài Facebook; tiêu đề, mô tả và mô tả ảnh cho Pinterest | Claude | |
| 3 | Kiểm theo quy tắc cố định: từ cấm, câu khuyến cáo bắt buộc, cụm "Thực phẩm bảo vệ sức khỏe", độ dài, không tự chèn link | Hệ thống | Có lỗi thì chặn duyệt |
| 4 | Đối chiếu bản nháp với bài gốc, trích câu căn cứ cho từng khẳng định | Claude | Có câu không căn cứ thì chặn duyệt |
| 5 | Chọn phiên bản, sửa nếu cần; chấm "đạt / chưa đạt" | Marketing | Sửa xong thì tự kiểm lại bước 3 và 4 |
| 6 | Duyệt | Pháp chế (bài nhắc sản phẩm, công dụng, kiến thức sức khỏe) hoặc Marketing (sự kiện, tin tức) | Sai vai thì không duyệt được |
| 7 | Khóa nội dung đã duyệt bằng mã băm | Hệ thống | Sửa dù một chữ thì hủy duyệt và hủy lịch |
| 8 | Đặt lịch: đăng ngay, khung giờ kế tiếp, hoặc giờ tự chọn (trong 14 ngày) | Marketing | |
| 9 | Đến giờ thì đăng; ngay trước khi đăng kiểm lại nội dung có đúng bản đã duyệt không | Hệ thống | Nút dừng khẩn chặn mọi lịch đăng |
| 10 | Đăng lên Facebook và Pinterest; link về website có gắn mã UTM. Kênh chưa có token thì đăng mô phỏng | Hệ thống | |
| 11 | Báo cáo: thời gian xử lý, tỷ lệ qua kiểm lần đầu, tỷ lệ "đạt", chi phí Claude, tương tác Facebook | Hệ thống | |
| 12 | Tinh chỉnh trên trang Cài đặt: giọng văn, bài mẫu, từ cấm, khung giờ, kênh | Marketing | |

Con người quyết định ở mọi điểm quan trọng: chọn và sửa, duyệt, đặt lịch, dừng khẩn, tinh chỉnh. Hệ thống không bao giờ tự đăng nội dung chưa có người duyệt.

## 2. Vai trò

Đăng nhập bằng một mật khẩu dùng chung (`DEMO_PASSWORD`). Khi duyệt, người dùng chọn vai và ghi tên; hệ thống lưu vai, tên, phiên bản, lần sửa và mã băm nội dung vào bảng `approvals`.

- **Marketing:** duyệt bài sự kiện, tin tức; chọn, sửa, đặt lịch.
- **Pháp chế:** bắt buộc với bài nhắc tên sản phẩm hoặc nói về tác dụng sức khỏe. Hệ thống tự gán yêu cầu này từ kết quả phân loại của Claude và danh sách sản phẩm (`src/worker/data/products.json`).

## 3. Trạng thái của một bài

`drafted` (chờ duyệt) → `approved` (đã duyệt) → `scheduled` (đã đặt lịch) → `publishing` → `published`. Ngoài ra có `failed` (đăng lỗi, đặt lịch lại được) và `cancelled`. Sửa nội dung bản đã duyệt thì bài quay về `drafted`. Bài `published` mà thiếu token được gắn nhãn **mô phỏng** (cột `jobs.simulated` cho Facebook, `pin_status = 'simulated'` cho Pinterest): robot đi đủ trạng thái nhưng không gọi API nào và không có số liệu tương tác.

## 4. Kiến trúc

| Thành phần | Vai trò |
|---|---|
| Cloudflare Worker (Hono, `src/worker/index.ts`) | Nhận `/api/*` và cron mỗi phút |
| Cloudflare D1 (SQLite) | Bài nguồn, bài đang xử lý, phiên bản, duyệt, nhật ký, cài đặt |
| Tệp tĩnh (`src/public/`) | Giao diện HTML/CSS/JS thuần |
| Claude API (`claude.ts`) | Soạn nháp và đối chiếu với bài gốc |
| `rules.ts` | Lớp kiểm cố định, không dùng AI |
| `workflow.ts` | Luật duyệt theo vai, mã băm, lịch đăng |
| `runner.ts`, `publish.ts` | Robot đăng (Facebook Graph API, Pinterest API v5) |
| `sources.ts` | Nguồn bài: `sample` hoặc `wordpress` |
| `report.ts` | Báo cáo luồng và số liệu Facebook |

Bí mật (khóa Claude, token, mật khẩu) nằm trong `.dev.vars` trên máy và trong kho bí mật của Cloudflare khi triển khai; cấu hình không bí mật nằm ở mục `[vars]` của `wrangler.toml`.

## 5. Màn hình

Ba phiên bản và kết quả kiểm (hai bản qua, một bản bị lớp đối chiếu chặn):

![Ba phiên bản kèm kết quả kiểm](images/drafts.png)

Bài đã duyệt: thấy vai, người duyệt và mã nội dung trong nhật ký:

![Bài đã duyệt](images/approval.png)

Báo cáo luồng, có bài "Đã đăng (mô phỏng)":

![Báo cáo](images/report.png)

## 6. Giới hạn

- Một tổ chức, một mật khẩu dùng chung theo vai; chưa có tài khoản riêng từng người.
- Hai kênh (Facebook Page, Pinterest), không tạo ảnh.
- Giới hạn số lần soạn mỗi ngày (`COMPOSE_PER_DAY`) để chặn chi phí vượt kiểm soát.
