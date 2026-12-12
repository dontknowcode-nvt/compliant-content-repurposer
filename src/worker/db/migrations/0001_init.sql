-- Dữ liệu của Compliant Content Repurposer: bài nguồn, bài đang xử lý, phiên bản, duyệt, lịch đăng, nhật ký.

-- Bài nguồn (chế độ sample: bài mẫu; chế độ wordpress: RSS cho bài mới, WordPress REST cho kho bài cũ). Chỉ đọc.
CREATE TABLE sources (
  id INTEGER PRIMARY KEY,              -- id bài trên website nguồn (WordPress) hoặc số thứ tự bài mẫu
  url TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  published_at TEXT NOT NULL,          -- giờ đăng trên web (ISO)
  category TEXT,
  origin TEXT NOT NULL,                -- 'rss' (bài mới) | 'archive' (kho bài cũ)
  image_url TEXT,
  content_text TEXT NOT NULL,          -- nội dung đã bỏ HTML
  fetched_at TEXT NOT NULL
);

-- Một "bài" = một bài nguồn đi qua luồng soạn → kiểm → duyệt → lịch → đăng.
CREATE TABLE jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_id INTEGER NOT NULL REFERENCES sources(id),
  status TEXT NOT NULL,                -- drafted | approved | scheduled | publishing | published | failed | cancelled
  needs_legal INTEGER NOT NULL DEFAULT 0,
  legal_reason TEXT,
  approved_variant_id INTEGER,
  scheduled_at TEXT,
  published_at TEXT,
  fb_post_id TEXT,
  fb_permalink TEXT,
  pin_status TEXT,                     -- off | prepared | published | failed
  pin_id TEXT,
  last_error TEXT,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  compose_ms INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_jobs_status ON jobs(status, scheduled_at);

-- Ba phiên bản mỗi bài. Sửa nội dung thì tăng version; kết quả kiểm gắn với version.
CREATE TABLE variants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id INTEGER NOT NULL REFERENCES jobs(id),
  idx INTEGER NOT NULL,
  tone TEXT NOT NULL,
  fb_text TEXT NOT NULL,
  pin_title TEXT NOT NULL,
  pin_desc TEXT NOT NULL,
  image_alt TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  edited INTEGER NOT NULL DEFAULT 0,
  rule_issues TEXT NOT NULL DEFAULT '[]',   -- JSON, kết quả quy tắc cố định của version hiện tại
  ai_check TEXT,                            -- JSON, kết quả Claude đối chiếu với bài gốc
  ai_check_version INTEGER,                 -- version mà ai_check áp dụng
  first_pass INTEGER,                       -- 1 nếu bản gốc (version 1) qua cả hai lớp kiểm
  feedback TEXT,                            -- good | bad
  feedback_reason TEXT,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_variants_job ON variants(job_id);

-- Vết duyệt: ai duyệt phiên bản nào, version nào, nội dung (băm) nào, lúc nào.
CREATE TABLE approvals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id INTEGER NOT NULL REFERENCES jobs(id),
  variant_id INTEGER NOT NULL,
  variant_version INTEGER NOT NULL,
  content_hash TEXT NOT NULL,
  role TEXT NOT NULL,                  -- marketing | legal
  approver TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_approvals_job ON approvals(job_id);

-- Nhật ký mọi thao tác.
CREATE TABLE audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id INTEGER,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  detail TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_audit_job ON audit(job_id);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Đếm số lần gọi Claude soạn bài theo ngày (giờ Việt Nam) để giới hạn toàn hệ thống.
CREATE TABLE usage_daily (
  day TEXT PRIMARY KEY,
  compose_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE login_attempts (
  ip_hash TEXT PRIMARY KEY,
  fail_count INTEGER NOT NULL,
  last_failed_at TEXT NOT NULL,
  locked_until TEXT
);
