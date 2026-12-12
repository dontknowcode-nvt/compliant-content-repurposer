# Ghi chú tuân thủ (Việt Nam)

> Đây là ghi chú kỹ thuật về cách quy định ảnh hưởng thiết kế, **không phải tư vấn pháp lý**. Văn bản thay đổi thường xuyên; hãy kiểm tra bản hiện hành và hỏi luật sư hoặc pháp chế của bạn. Nguồn tra cứu lần cuối ngày 20/11/2026.

## Quy định nào ảnh hưởng thiết kế

Bộ quy tắc mặc định dành cho **thực phẩm bảo vệ sức khỏe (TPBVSK)** tại Việt Nam:

| Yêu cầu | Căn cứ | Hiện thực trong hệ thống |
|---|---|---|
| Quảng cáo TPBVSK phải được xác nhận nội dung trước khi đăng, và chỉ được quảng cáo **đúng nội dung đã xác nhận** | Nghị định 15/2018/NĐ-CP, Điều 26–27 ([toàn văn](https://vanban.vcci.com.vn/nghi-dinh-152018nd-cp-huong-dan-luat-an-toan-thuc-pham)) | AI chỉ chuyển thể từ bài đã duyệt; lớp đối chiếu chặn khẳng định không có căn cứ; người duyệt bắt buộc |
| Cấm dùng hình ảnh, tên, thư của cơ sở y tế, bác sĩ, dược sĩ, người bệnh để quảng cáo | Nghị định 15/2018, Điều 27 khoản 2 | Từ cấm ("bác sĩ khuyên"…), quy tắc câu lệnh số 4 và 7 |
| Bắt buộc câu "Thực phẩm này không phải là thuốc và không có tác dụng thay thế thuốc chữa bệnh" | Nghị định 15/2018, Điều 27 khoản 3 | Lớp kiểm cố định đòi câu này khi bài nhắc sản phẩm |
| Quảng cáo TPBVSK phải có cụm "Thực phẩm bảo vệ sức khỏe", công dụng, cảnh báo | Nghị định 342/2025/NĐ-CP, Điều 5 ([Điều 5](https://hethongphapluat.com/nghi-dinh-342-2025-nd-cp-huong-dan-luat-quang-cao/dieu-5)) | Cụm bắt buộc trước tên sản phẩm; đổi trong Cài đặt |
| Trang thông tin điện tử và mạng xã hội là phương tiện quảng cáo | Luật Quảng cáo 16/2012/QH13, Điều 17 ([Điều 17](https://hethongphapluat.com/luat-quang-cao-2012/dieu-17)) | Mọi bài đăng cho bên ngoài đều qua người duyệt |

Hệ thống không tự xin hay lưu giấy xác nhận nội dung quảng cáo; việc đó tổ chức của bạn làm ngoài hệ thống.

## Đổi bộ quy tắc cho ngành khác

Mỹ phẩm, dược, tài chính… có quy định riêng. Các chỗ cần đổi:

1. **Từ cấm, câu bắt buộc, cụm bắt buộc:** trang Cài đặt (`banned_words`, `mandatory_sentence`, `product_phrase`).
2. **Quy tắc trong câu lệnh:** mục "Quy tắc bắt buộc" của `writerSystem` và `CHECKER_SYSTEM` trong `src/worker/prompts.ts`.
3. **Danh sách sản phẩm** để phát hiện bài nhắc sản phẩm: `src/worker/data/products.json`.
4. **Vai duyệt:** loại bài nào cần Pháp chế được quyết định ở `createJob` trong `src/worker/jobs.ts` (biến `needsLegal`); luật duyệt theo vai nằm ở `src/worker/workflow.ts`.

Sau khi đổi, nhờ người am hiểu quy định của ngành đó rà lại bộ quy tắc trước khi đăng bài thật.
