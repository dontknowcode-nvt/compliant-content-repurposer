# AGENTS.md

Hướng dẫn cho AI agent làm việc trong repo này.

## Dự án là gì

Compliant Content Repurposer: chuyển bài website thành bài Facebook, Pinterest bằng Claude, kiểm tuân thủ hai lớp (quy tắc cố định + model đối chiếu với bài gốc), duyệt theo vai, đăng theo lịch. Bộ quy tắc mặc định: thực phẩm bảo vệ sức khỏe tại Việt Nam. Đọc `README.md` và `docs/01-how-it-works.md` trước.

## Công nghệ

Cloudflare Workers (Hono, TypeScript), D1 (SQLite), Anthropic SDK; giao diện HTML/CSS/JS thuần (không bước build). Test bằng `node --test` qua `tsx`.

## Cấu trúc

- `src/worker/`: `index.ts` (định tuyến), `prompts.ts`, `rules.ts` (lớp kiểm cố định), `workflow.ts` (luật duyệt, mã băm, lịch), `jobs.ts`, `claude.ts`, `sources.ts`, `runner.ts` + `publish.ts` (robot đăng), `report.ts`, `auth.ts`, `store.ts`.
- `src/worker/data/`: bài nguồn mẫu, danh sách sản phẩm. `src/worker/db/migrations/`: cấu trúc database.
- `src/public/`: giao diện. `scripts/`: `dev.mjs` (dev kèm đồng hồ cron), `render-prompts.ts`.
- `docs/`: tài liệu tiếng Việt.

## Quy tắc bắt buộc

- Bí mật (khóa API, token, mật khẩu) không commit; để trong `.dev.vars` (đã gitignore).
- Nội dung AI tạo cho bên ngoài phải qua người duyệt; không thêm đường tắt bỏ qua bước duyệt hay lớp kiểm.
- Dữ liệu mẫu (bài viết, sản phẩm, tên thương hiệu) tự viết, không chép từ website hay thương hiệu có thật.
- Tài liệu tiếng Việt; tên file, biến, hàm tiếng Anh.
- Không gọi API Facebook, Pinterest thật khi chạy test hoặc thử nghiệm; thiếu token thì hệ thống đăng mô phỏng.

## Lệnh

```bash
npm ci
cp .dev.vars.example .dev.vars   # điền khóa Claude và các chuỗi ngẫu nhiên
npm run db:migrate:local
npm run dev                      # http://localhost:8787
npm test                         # kiểm kiểu + test
```
