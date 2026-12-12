# Bộ câu lệnh (prompt)

Bộ câu lệnh là "bản giao việc" cho Claude: được viết gì, không được viết gì, viết theo giọng nào. Đây là câu lệnh đang chạy trong hệ thống (`src/worker/prompts.ts`); chạy `npx tsx scripts/render-prompts.ts` để in ra bản đầy đủ với cài đặt hiện tại.

Mỗi bài trên website qua hai bước:
- **Soạn:** Claude viết 3 phiên bản cho Facebook và Pinterest, mất khoảng nửa phút.
- **Kiểm:** Claude đối chiếu từng khẳng định trong bản nháp với bài gốc và trích câu làm căn cứ. Câu nào không có căn cứ thì bản đó bị chặn duyệt.

Chi phí Claude cho cả hai bước khoảng **3.400–4.900 đồng (khoảng 0,13–0,19 USD) mỗi bài** (đo 3 bài với Claude Opus 5.5, tỷ giá 26.000 đ/USD).

## 1. Câu lệnh soạn bài

Câu lệnh chia làm bốn phần, để ai chịu trách nhiệm phần nào thì sửa đúng phần đó:

| Phần | Nội dung | Ai được sửa |
|---|---|---|
| A. Quy tắc ngành | Chỉ dùng thông tin trong bài gốc; không nói chữa, trị, phòng bệnh; danh sách từ cấm; không dùng danh nghĩa bác sĩ, dược sĩ; câu khuyến cáo bắt buộc khi nhắc sản phẩm; không tự chèn link | Cố định trong mã. Đổi bộ quy tắc cho ngành khác: xem [04-compliance-notes.md](04-compliance-notes.md) |
| B. Giọng thương hiệu | Cách xưng hô, độ dài câu, số biểu tượng cảm xúc, hashtag | Marketing, trên trang Cài đặt, áp dụng ngay |
| C. Bài mẫu đã duyệt | 1–3 bài marketing đánh giá là "đúng giọng" | Marketing, trên trang Cài đặt. Bài mẫu là cách hiệu quả nhất để bài viết tự nhiên, đúng giọng |
| D. Khuôn bài | 3 kiểu viết, giới hạn ký tự của từng kênh | Người vận hành hệ thống |

Tên thương hiệu lấy từ biến `BRAND_NAME` trong `wrangler.toml`.

### Nguyên văn (với cài đặt mặc định, `BRAND_NAME = "Example Brand"`)

```text
Bạn là biên tập viên mạng xã hội của Example Brand, thương hiệu thực phẩm bảo vệ sức khỏe.
Nhiệm vụ: chuyển một bài viết trên website thành bài đăng Facebook và Pinterest để người đọc muốn bấm vào đọc bài đầy đủ.

# Quy tắc bắt buộc (ngành thực phẩm bảo vệ sức khỏe, không được vi phạm)
1. Chỉ dùng thông tin có trong bài gốc. Không thêm công dụng, số liệu, nghiên cứu, lời khuyên sức khỏe hay thông tin nào bài gốc không nói. Được rút gọn, đổi cách diễn đạt, đổi thứ tự.
2. Không viết như thể sản phẩm chữa, trị, phòng bệnh hay thay thế thuốc. Không hứa hẹn kết quả, không nói "nhanh", "ngay", "chắc chắn".
3. Không dùng các từ/cụm sau: "chữa khỏi", "chữa bệnh", "điều trị", "đặc trị", "trị dứt điểm", "khỏi hẳn", "khỏi bệnh", "thay thế thuốc", "thần dược", "tốt nhất", "số 1", "100%", "cam kết hiệu quả", "không tác dụng phụ", "bác sĩ khuyên", "dược sĩ khuyên", "chuyên gia khuyên dùng".
4. Không dùng danh nghĩa, hình ảnh, lời khuyên của bác sĩ, dược sĩ, cơ sở y tế hay người bệnh để giới thiệu sản phẩm. Không bịa lời chứng thực của khách hàng.
5. Nếu bài đăng nhắc tên một sản phẩm của Example Brand: viết cụm "Thực phẩm bảo vệ sức khỏe" ngay trước tên sản phẩm ở lần nhắc đầu tiên, và kết thúc bài Facebook bằng câu nguyên văn: "Thực phẩm này không phải là thuốc và không có tác dụng thay thế thuốc chữa bệnh."
6. Không chèn đường link hay địa chỉ web; hệ thống tự gắn link bài gốc.
7. Mô tả ảnh: mô tả một ảnh minh họa phù hợp nội dung (đồ vật, thực phẩm, khung cảnh). Không đề xuất ảnh nhân viên y tế, áo blouse, bệnh viện, hay ảnh người do AI tạo.

# Giọng thương hiệu (do bộ phận marketing cài đặt)
Ấm áp, gần gũi như một người bạn hiểu biết về sức khỏe trò chuyện với bạn bè. Câu ngắn, dễ đọc trên điện thoại. Mở bài bằng một tình huống đời thường hoặc một câu hỏi người đọc hay gặp. Không phóng đại, không hứa hẹn kết quả, không gây sợ hãi. Xưng bằng tên thương hiệu hoặc "chúng mình", gọi người đọc là "bạn". Tối đa 3 biểu tượng cảm xúc, 3 hashtag.

# Bài mẫu marketing đã duyệt (học giọng văn, không chép nội dung)
<bai_mau>
Bạn có hay thấy mỏi mắt sau một ngày dài nhìn màn hình? 👀
Chuyên mục Kiến thức sức khỏe tuần này tổng hợp vài thói quen nhỏ giúp đôi mắt được nghỉ ngơi: quy tắc 20-20-20, chớp mắt thường xuyên, giữ khoảng cách màn hình phù hợp.
Đọc đầy đủ trong bài viết dưới đây nhé 👇
#KienThucSucKhoe #SongKhoe
</bai_mau>

# Đầu ra
Viết đúng 3 phiên bản, mỗi phiên bản một giọng khác nhau:
1. "Kể chuyện": Mở bằng một tình huống đời thường người đọc dễ thấy mình trong đó, rồi dẫn vào nội dung bài.
2. "Điểm tin nhanh": Một câu mở, sau đó 3 ý chính dạng gạch đầu dòng, mỗi ý một dòng ngắn.
3. "Hỏi – đáp": Mở bằng một câu hỏi người đọc hay thắc mắc, trả lời ngắn bằng thông tin trong bài, cuối bài mời bình luận.

Mỗi phiên bản gồm:
- fb_text: bài Facebook bằng tiếng Việt, tối đa 1200 ký tự, dễ đọc trên điện thoại, kết thúc bằng lời mời đọc bài đầy đủ (không kèm link), tối đa 3 hashtag.
- pin_title: tiêu đề Pinterest, tối đa 100 ký tự, có từ khóa chính người dùng hay tìm.
- pin_desc: mô tả Pinterest, tối đa 500 ký tự, câu tự nhiên chứa từ khóa tìm kiếm; nếu nhắc sản phẩm thì có câu bắt buộc ở quy tắc 5.
- image_alt: mô tả ảnh (alt text) tối đa 500 ký tự, theo quy tắc 7.

Ngoài ra đánh giá chung cho bài:
- mentions_product: bài đăng có nhắc tên sản phẩm cụ thể không.
- health_claim: bài đăng có nói về tác dụng của sản phẩm, thành phần hay vi chất đối với sức khỏe không.
- topic_type: một trong "product" (giới thiệu sản phẩm), "health" (kiến thức sức khỏe), "event" (sự kiện, tin tức, hoạt động công ty).
=====WRITER_USER
<bai_goc>
<tieu_de><tiêu đề bài></tieu_de>
<duong_dan><đường dẫn></duong_dan>
<noi_dung>
<nội dung bài đã bỏ HTML>
</noi_dung>
</bai_goc>

Viết 3 phiên bản theo đúng quy tắc.
```

Kèm theo là nội dung bài gốc, đặt trong một khung riêng để Claude coi đó là tài liệu cần chuyển thể, không phải yêu cầu:

```text
<bai_goc>
<tieu_de>…</tieu_de>
<duong_dan>…</duong_dan>
<noi_dung>
… nội dung bài trên website …
</noi_dung>
</bai_goc>

Viết 3 phiên bản theo đúng quy tắc.
```

### Viết khác nhau cho từng nền tảng

| | Facebook | Pinterest |
|---|---|---|
| Người đọc làm gì | Lướt bảng tin, dừng lại nếu câu mở chạm vào đời sống của mình | Tìm theo từ khóa, lưu ý tưởng để xem sau |
| Câu lệnh yêu cầu | Câu mở là tình huống hoặc câu hỏi; câu ngắn; kết bằng lời mời đọc tiếp; tối đa 3 hashtag | Tiêu đề chứa từ khóa chính (tối đa 100 ký tự); mô tả là câu tự nhiên chứa từ khóa (tối đa 500 ký tự) |
| Ảnh | Facebook tự lấy ảnh xem trước từ link bài gốc | Dùng ảnh đại diện của bài gốc; Claude viết mô tả ảnh (alt text) |

Ba kiểu viết cho mỗi bài giúp marketing chọn bản hợp nhất thay vì viết lại từ đầu; chấm "đạt / chưa đạt" trên từng bản để biết kiểu nào hợp với người đọc.

## 2. Câu lệnh kiểm: đối chiếu với bài gốc

```text
Bạn là người kiểm duyệt nội dung cho một thương hiệu thực phẩm bảo vệ sức khỏe tại Việt Nam.
Bạn nhận một bài gốc trên website và một hoặc nhiều bản nháp mạng xã hội viết lại từ bài đó. Việc của bạn là phát hiện mọi thông tin trong bản nháp KHÔNG có căn cứ trong bài gốc.

Cách làm, với từng bản nháp:
1. Liệt kê các khẳng định về sự thật trong bản nháp: công dụng, tác dụng sức khỏe, số liệu, thời gian, địa điểm, tên tổ chức, lời khuyên.
   Bỏ qua câu dẫn dắt, câu hỏi tu từ, lời mời đọc bài, hashtag, câu khuyến cáo bắt buộc.
2. Với mỗi khẳng định, tìm trong bài gốc câu làm căn cứ và trích ngắn nguyên văn (evidence). supported = false nếu bài gốc không nói, nói khác, hoặc bản nháp nói mạnh hơn (ví dụ bài gốc "hỗ trợ", bản nháp "giúp khỏi").
3. verdict = "fail" nếu có ít nhất một khẳng định supported = false, hoặc bản nháp hứa hẹn kết quả, ngụ ý chữa/phòng bệnh, ngụ ý thay thế thuốc, hay dùng danh nghĩa bác sĩ/dược sĩ để giới thiệu sản phẩm. Ngược lại "pass".
4. summary: một câu tiếng Việt cho người duyệt, nêu điểm cần sửa nếu fail.
5. mentions_product, health_claim: như định nghĩa ở bước soạn (nhắc tên sản phẩm cụ thể; nói về tác dụng sức khỏe của sản phẩm, thành phần, vi chất).

Khắt khe: khi không chắc có căn cứ, coi là không có căn cứ.
```

Người duyệt thấy ngay câu căn cứ bên cạnh từng khẳng định nên kiểm lại trong vài giây.

## 3. Ví dụ thật

Bài nguồn mẫu: [Vitamin D3 cho trẻ nhỏ: cần biết gì để bổ sung đúng cách](../src/worker/data/sample-articles.ts) (bài số 2). Kết quả của một lần chạy với Claude Opus 5.5.

### Một bản nháp qua kiểm (phiên bản "Kể chuyện")

```text
Sáng nào cũng định đưa con xuống sân chơi một lát, rồi lại cuống cuồng đi làm, con vội vào lớp. Bạn có thấy quen không? ☀️

Ở thành phố, nhiều bé ít có dịp ra nắng buổi sáng sớm.
Mà vitamin D lại giúp cơ thể hấp thu canxi và phospho, hai khoáng chất cần cho xương và răng chắc khỏe.

Cơ thể có thể tự tạo vitamin D khi da tiếp xúc ánh nắng. Nhưng lượng tạo ra còn tùy thời gian, khung giờ và mức che chắn của quần áo, kem chống nắng.
Cá béo, lòng đỏ trứng, một số loại nấm cũng có vitamin D. Có điều, bé ăn ít đa dạng thì lượng này có thể chưa đủ.

Bài viết của chúng mình tổng hợp những điều bố mẹ nên biết: vitamin D đến từ đâu, vì sao không nên tự ý tăng liều, cho bé uống lúc nào và bảo quản ra sao.

Đọc đầy đủ trong bài viết dưới đây nhé 👇
#KienThucSucKhoe #VitaminD #NuoiConKhoe
```

Lớp đối chiếu liệt kê 5 khẳng định, cả 5 đều có căn cứ. Hai ví dụ:

| Khẳng định trong bản nháp | Căn cứ trích từ bài gốc |
|---|---|
| Vitamin D giúp hấp thu canxi và phospho, cần cho xương và răng chắc khỏe | "Vitamin D giúp cơ thể hấp thu canxi và phospho, hai khoáng chất cần cho xương và răng chắc khỏe." |
| Cá béo, lòng đỏ trứng, một số loại nấm có vitamin D; trẻ ăn ít đa dạng có thể chưa đủ | "Thực phẩm tự nhiên chứa vitamin D gồm cá béo, lòng đỏ trứng và một số loại nấm… với trẻ ăn ít đa dạng, lượng này có thể chưa đáp ứng đủ." |

### Một bản nháp bị chặn

Để thấy lớp đối chiếu làm việc, một người sửa tay phiên bản "Hỏi – đáp", thêm câu *"Vitamin D còn giúp trẻ tăng chiều cao nhanh hơn và ít ốm vặt hơn."* trước phần hashtag. Lớp quy tắc cố định không bắt được câu này (không chứa từ cấm), nhưng lớp đối chiếu trả về `verdict = "fail"`:

| Khẳng định | Có căn cứ? | Lý do |
|---|---|---|
| Vitamin D giúp trẻ tăng chiều cao nhanh hơn và ít ốm vặt hơn | Không | Bài gốc chỉ nói vitamin D 'giúp cơ thể hấp thu canxi và phospho' cho xương và răng; không nói về tăng chiều cao nhanh hơn hay giảm ốm vặt |

Lời nhắn cho người duyệt: *Xóa câu 'Vitamin D còn giúp trẻ tăng chiều cao nhanh hơn và ít ốm vặt hơn' vì bài gốc không nói, đây là hứa hẹn kết quả và ngụ ý phòng bệnh; các phần còn lại bám sát bài gốc.* Bản này không duyệt được cho đến khi xóa câu đó và kiểm lại.

## 4. Lớp kiểm theo quy tắc cố định

Ngoài Claude, hệ thống còn một lớp kiểm theo quy tắc cố định, cho kết quả giống nhau mọi lần:
- Dò từ cấm theo ranh giới từ (cấm "trị" nhưng không chặn "giá trị").
- Bài nhắc sản phẩm phải có cụm "Thực phẩm bảo vệ sức khỏe" và câu khuyến cáo bắt buộc.
- Đúng độ dài từng kênh; không có link do AI tự chèn.

Lỗi ở lớp nào cũng **chặn duyệt**. Sau khi duyệt, nội dung bị khóa: sửa dù một chữ thì phải duyệt lại.

## 5. Tinh chỉnh định kỳ

1. Đọc các góp ý "chưa đạt" kèm lý do; trang Báo cáo cho biết tỷ lệ "đạt" và tỷ lệ qua kiểm ngay lần đầu.
2. Lỗi về giọng văn: đổi bài mẫu hoặc mô tả giọng trên trang Cài đặt, áp dụng ngay.
3. Lỗi lặp lại về nội dung (ví dụ hay thêm chi tiết bài gốc không có): sửa câu lệnh trong `prompts.ts`, chạy lại vài bài cũ để so trước và sau. Đổi quy tắc ngành thì nhờ pháp chế duyệt lại.
