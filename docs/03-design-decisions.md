# Quyết định thiết kế

Mỗi mục: chọn gì và vì sao.

## 1. AI chỉ chuyển thể từ nội dung đã duyệt, không viết mới công dụng
Với ngành có quy định quảng cáo chặt, rủi ro lớn nhất là AI "sáng tạo" thêm công dụng. Vì vậy câu lệnh chỉ cho phép rút gọn, đổi cách diễn đạt, đổi thứ tự những gì bài gốc đã nói; bài gốc là nội dung đã được tổ chức xác nhận trên website.

## 2. Kiểm hai lớp: quy tắc cố định và model đối chiếu
Quy tắc cố định (từ cấm, câu bắt buộc, độ dài) rẻ, nhanh, cho kết quả giống nhau mọi lần, nhưng không hiểu nghĩa. Model đối chiếu từng khẳng định với bài gốc và trích câu căn cứ, bắt được câu "nghe hợp lý" mà bài gốc không nói. Hai lớp bổ sung cho nhau; lỗi ở lớp nào cũng chặn duyệt. Model không làm cổng duy nhất vì nó có thể sót.

## 3. Người duyệt bắt buộc, vai theo loại bài
Máy kiểm trước, người quyết định. Bài nhắc sản phẩm hoặc tác dụng sức khỏe cần vai Pháp chế; bài sự kiện, tin tức chỉ cần Marketing. Hệ thống gán yêu cầu này từ phân loại của Claude cộng danh sách sản phẩm, nên người soạn không tự bỏ qua được.

## 4. Duyệt gắn với mã băm nội dung
Lần duyệt lưu mã băm của đúng nội dung được xem. Sửa dù một chữ thì mã băm đổi, lần duyệt mất hiệu lực và lịch đăng bị hủy; robot còn kiểm lại mã băm ngay trước khi đăng. Nhờ vậy "đã duyệt" luôn có nghĩa là "đã duyệt đúng chữ này".

## 5. Nút dừng khẩn và giới hạn soạn mỗi ngày
Một công tắc chặn mọi lịch đăng ngay lập tức, lịch vẫn được giữ nguyên để bật lại. Giới hạn số lần soạn mỗi ngày (`COMPOSE_PER_DAY`) chặn chi phí API vượt kiểm soát nếu khóa bị lạm dụng hoặc có lỗi lặp.

## 6. Tự xây trên Cloudflare thay vì n8n hoặc Make
Tự xây cho phép đưa luật duyệt theo vai, mã băm và vết duyệt vào lõi, và chi phí hạ tầng gần bằng 0 ở quy mô vài chục bài mỗi tháng. Đổi lại phải tự bảo trì mã, ít kênh hơn, giao diện đơn giản. n8n hoặc Make hợp hơn khi cần nhiều kênh và nhiều tích hợp có sẵn, quy trình duyệt đơn giản (ví dụ duyệt bằng một tin nhắn Slack hoặc Telegram), và đội không có người viết mã. Nếu bạn ở trường hợp đó, dùng các mẫu RSS → AI → duyệt có sẵn của chúng sẽ nhanh hơn.

## 7. Dùng model mạnh nhất để viết
Số bài ít (vài chục mỗi tháng) nên chênh lệch chi phí giữa các model chỉ vài trăm đồng mỗi bài, trong khi chất lượng và việc tuân thủ chỉ dẫn quan trọng hơn. Mặc định là Claude Opus 5.5, khoảng 0,13–0,19 USD mỗi bài gồm cả đối chiếu; đổi bằng biến `MODEL`. Với khối lượng lớn, thử model nhỏ hơn cho bước soạn và giữ model mạnh cho bước đối chiếu.

## 8. Đo bằng tương tác và lượt về website, không đo số bài
Số bài đăng không nói lên hiệu quả. Hệ thống gắn mã UTM vào mọi link về website, đọc số liệu tương tác của Facebook, và báo cáo thêm tỷ lệ bản nháp qua kiểm lần đầu, tỷ lệ "đạt", chi phí mỗi bài để biết câu lệnh đang tốt lên hay xấu đi.
