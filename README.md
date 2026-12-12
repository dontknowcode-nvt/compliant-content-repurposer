# Compliant Content Repurposer

Chuyển bài viết trên website thành bài Facebook và Pinterest bằng Claude, kiểm tuân thủ hai lớp, để người có thẩm quyền duyệt rồi robot đăng theo lịch. Chạy trên Cloudflare Workers + D1.

![Ba phiên bản kèm kết quả kiểm](docs/images/drafts.png)

## Bài toán

Ở ngành có quy định quảng cáo chặt (thực phẩm bảo vệ sức khỏe, mỹ phẩm, dược, tài chính), viết bài mạng xã hội từ bài trên website tốn công và dễ sai: chỉ cần một câu "giúp khỏe nhanh hơn" mà bài gốc không có là vi phạm. Dùng AI viết thì nhanh nhưng AI hay thêm công dụng. Dự án này để AI viết nhanh, còn máy và người cùng giữ cửa: AI **chỉ chuyển thể** những gì bài gốc đã nói.

## Điểm nổi bật

- **Kiểm hai lớp, có trích căn cứ.** Lớp 1 là quy tắc cố định (từ cấm, câu khuyến cáo bắt buộc, độ dài). Lớp 2 là Claude đối chiếu từng khẳng định với bài gốc và trích câu làm căn cứ; khẳng định nào không có căn cứ thì chặn duyệt.
- **Duyệt theo vai, khóa bằng mã băm.** Bài nhắc sản phẩm hoặc nói về sức khỏe cần Pháp chế; sự kiện, tin tức cần Marketing. Sửa dù một chữ sau khi duyệt thì lần duyệt mất hiệu lực.
- **Robot đăng theo lịch, có nút dừng khẩn.** Cron mỗi phút; kiểm lại mã băm ngay trước khi đăng; dừng khẩn chặn mọi lịch.
- **Báo cáo.** Link về website gắn UTM; báo cáo thời gian xử lý, tỷ lệ qua kiểm lần đầu, chi phí mỗi bài, tương tác Facebook.

## So với cách làm phổ biến

| | Repo này | Mẫu n8n (RSS → AI → duyệt qua Telegram/Slack) | Công cụ lên lịch như Postiz |
|---|---|---|---|
| Kiểm tuân thủ và vết duyệt | Mạnh: hai lớp kiểm, duyệt theo vai, mã băm, nhật ký | Tự dựng; duyệt thường là một tin nhắn | Không phải trọng tâm |
| Số kênh mạng xã hội | Yếu: Facebook Page, Pinterest | Tùy node có sẵn | Mạnh: nhiều kênh |
| Tạo ảnh | Không | Tự nối thêm | Có tính năng tạo nội dung và ảnh |
| Độ hoàn thiện, cộng đồng | Thấp: dự án nhỏ | Cao: nền tảng trưởng thành | Cao |

Nếu bạn cần nhiều kênh và quy trình duyệt đơn giản, các lựa chọn bên phải nhanh hơn. Repo này hợp khi **kiểm tuân thủ và vết duyệt là yêu cầu cứng**.

## Kiến trúc

```mermaid
flowchart LR
  S[Bài nguồn: mẫu hoặc WordPress] --> C[Claude soạn 3 bản]
  C --> R[Kiểm quy tắc cố định]
  R --> V[Claude đối chiếu bài gốc]
  V --> H[Người duyệt theo vai]
  H --> L[Khóa mã băm, đặt lịch]
  L --> P[Robot đăng: Facebook, Pinterest]
  P --> B[Báo cáo]
```

Chi tiết: [docs/01-how-it-works.md](docs/01-how-it-works.md).

## Chạy trên máy

Cần Node.js bản mới (đã chạy thử trên Node 26) và một khóa [Claude API](https://platform.claude.com/). Không cần tài khoản mạng xã hội: thiếu token thì hệ thống **đăng mô phỏng** (ghi rõ trên giao diện và báo cáo, không gửi gì ra ngoài).

```bash
npm ci
cp .dev.vars.example .dev.vars    # điền ANTHROPIC_API_KEY; tạo 3 chuỗi còn lại bằng: openssl rand -base64 32
npm run db:migrate:local
npm run dev                       # http://localhost:8787 (kèm đồng hồ cron mỗi phút)
npm test
```

Mở trang, đăng nhập bằng `DEMO_PASSWORD`, vào **Bài nguồn** → soạn một bài → duyệt → **Đăng ngay**; khoảng 1 phút sau bài hiện "Đã đăng (mô phỏng)".

## Tùy biến

Biến cấu hình ở mục `[vars]` của `wrangler.toml`:

- `BRAND_NAME`: tên thương hiệu dùng trong câu lệnh viết bài.
- `MODEL`: model viết bài (mặc định `claude-opus-5-5`).
- `SOURCE_MODE`: `sample` (8 bài mẫu) hoặc `wordpress`; với `wordpress` điền `SOURCE_SITE_URL` (đọc RSS và WordPress REST của website đó) và tùy chọn `SOURCE_ARCHIVE_CATEGORY` (mã chuyên mục làm kho bài cũ).
- Giọng văn, bài mẫu, từ cấm, câu bắt buộc, khung giờ, kênh: trang **Cài đặt** trong giao diện.
- Bộ quy tắc cho ngành khác: xem [docs/04-compliance-notes.md](docs/04-compliance-notes.md).

## Nối Facebook, Pinterest của bạn

Điền vào `.dev.vars` (hoặc `wrangler secret put` khi deploy):

- **Facebook:** `FB_PAGE_ID`, `FB_PAGE_TOKEN` (token dài hạn của Page, quyền `pages_manage_posts`, `pages_read_engagement`, `read_insights`). Ứng dụng Meta ở chế độ công khai cần trang chính sách riêng tư; có mẫu ở `src/public/privacy.html`, hãy sửa theo tổ chức của bạn.
- **Pinterest:** `PINTEREST_TOKEN`, `PINTEREST_BOARD_ID`. Quyền Trial chỉ cho ghim sandbox (`PINTEREST_API_BASE = "https://api-sandbox.pinterest.com"`); muốn ghim công khai cần quyền **Standard** và đổi sang `https://api.pinterest.com`. Bài nguồn cần có ảnh đại diện (nguồn WordPress).

## Deploy lên Cloudflare của bạn

```bash
npx wrangler d1 create compliant-content-repurposer-db   # chép database_id vào wrangler.toml
npm run db:migrate:remote
npx wrangler secret put ANTHROPIC_API_KEY                # lặp lại cho DEMO_PASSWORD, SESSION_SECRET, IP_SALT
npm run deploy
```

## Chi phí

Đo với Claude Opus 5.5 (3 bài, mỗi bài gồm 3 phiên bản và đối chiếu): khoảng **3.400–4.900 đồng, tương đương 0,13–0,19 USD mỗi bài**. Giới hạn số lần soạn mỗi ngày bằng `COMPOSE_PER_DAY`. Hạ tầng Cloudflare ở quy mô nhỏ gần như miễn phí.

## Giới hạn đã biết

- Một tổ chức; đăng nhập bằng một mật khẩu dùng chung, người duyệt tự chọn vai và ghi tên.
- Chỉ hai kênh (Facebook Page, Pinterest); không tạo ảnh.
- Công cụ hỗ trợ, **không phải tư vấn pháp lý**: bộ quy tắc mặc định cần được người am hiểu quy định của bạn rà lại.
- Bài viết, sản phẩm và tên thương hiệu mặc định là dữ liệu mẫu tự soạn để minh họa.

## Góp ý

Chào đón issue và pull request. Giấy phép: [MIT](LICENSE).

## English summary

Compliant Content Repurposer turns website articles into Facebook and Pinterest posts with Claude, built for industries with strict advertising rules (the default rule set targets health supplements in Vietnam; docs are in Vietnamese). Every draft passes two checks: fixed rules, then a model that verifies each claim against the source article and quotes its evidence. A role-based human approval is required, approvals are locked to a content hash, and a scheduler publishes via the Facebook Graph API and Pinterest API v5, with a kill switch. It runs on Cloudflare Workers + D1; you only need a Claude API key to try the whole flow, since publishing is simulated until you add social tokens. MIT licensed. Not legal advice.
