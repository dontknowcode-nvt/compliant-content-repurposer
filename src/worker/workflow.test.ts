import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { QUOTA_SQL } from "./jobs";
import { activeApproval, canApprove, contentHash, isDue, nextSlot, vnDay, type ApprovalRow, type VariantRow } from "./workflow";

const passCheck = JSON.stringify({ verdict: "pass", summary: "", claims: [], mentions_product: false, health_claim: false });
function variant(over: Partial<VariantRow> = {}): VariantRow {
  return {
    id: 1, job_id: 1, idx: 1, tone: "Kể chuyện",
    fb_text: "Nội dung", pin_title: "Tiêu đề", pin_desc: "Mô tả", image_alt: "Ảnh",
    version: 1, rule_issues: "[]", ai_check: passCheck, ai_check_version: 1, ...over,
  };
}

test("chỉ duyệt khi qua quy tắc cố định và Claude đối chiếu đúng phiên bản hiện tại", () => {
  assert.equal(canApprove(variant(), "marketing", false).ok, true);
  assert.equal(canApprove(variant({ rule_issues: JSON.stringify([{ level: "block", field: "fb_text", message: "x" }]) }), "marketing", false).ok, false);
  assert.equal(canApprove(variant({ ai_check: null, ai_check_version: null }), "marketing", false).ok, false);
  // Sửa sau khi Claude kiểm: version 2 nhưng kết quả kiểm của version 1 → chưa duyệt được.
  assert.equal(canApprove(variant({ version: 2 }), "marketing", false).ok, false);
  assert.equal(canApprove(variant({ ai_check: passCheck.replace('"pass"', '"fail"') }), "marketing", false).ok, false);
});

test("bài nhắc sản phẩm/công dụng cần pháp chế; marketing không duyệt thay được", () => {
  assert.equal(canApprove(variant(), "marketing", true).ok, false);
  assert.equal(canApprove(variant(), "legal", true).ok, true);
  assert.equal(canApprove(variant(), "legal", false).ok, true);
});

test("khóa phiên bản sau duyệt: sửa nội dung làm lần duyệt mất hiệu lực", async () => {
  const v = variant();
  const hash = await contentHash(v);
  const approvals: ApprovalRow[] = [
    { variant_id: 1, variant_version: 1, content_hash: hash, role: "marketing", approver: "Lan", revoked_at: null, created_at: "t" },
  ];
  assert.ok(activeApproval(approvals, v, hash));
  const edited = variant({ version: 2, fb_text: "Nội dung đã sửa" });
  assert.equal(activeApproval(approvals, edited, await contentHash(edited)), null);
  // Cùng version nhưng nội dung khác (sửa thẳng database) cũng bị chặn nhờ mã băm.
  const tampered = variant({ fb_text: "Sửa lén" });
  assert.equal(activeApproval(approvals, tampered, await contentHash(tampered)), null);
  // Lần duyệt bị thu hồi không còn hiệu lực.
  assert.equal(activeApproval([{ ...approvals[0], revoked_at: "t2" }], v, hash), null);
});

test("đến giờ đăng: đúng trạng thái, đã tới giờ, không bật dừng khẩn", () => {
  const now = "2026-11-20T10:00:00.000Z";
  assert.equal(isDue("scheduled", "2026-11-20T09:59:00.000Z", now, false), true);
  assert.equal(isDue("scheduled", "2026-11-20T10:01:00.000Z", now, false), false);
  assert.equal(isDue("scheduled", "2026-11-20T09:59:00.000Z", now, true), false);
  assert.equal(isDue("approved", "2026-11-20T09:59:00.000Z", now, false), false);
});

test("khung giờ đăng kế tiếp theo giờ Việt Nam", () => {
  const slots = ["08:30", "12:00", "20:00"];
  // 10:00 giờ VN (03:00Z) → 12:00 VN cùng ngày (05:00Z)
  assert.equal(nextSlot(slots, Date.parse("2026-11-20T03:00:00Z")), "2026-11-20T05:00:00.000Z");
  // 21:00 VN (14:00Z) → 08:30 VN hôm sau (01:30Z)
  assert.equal(nextSlot(slots, Date.parse("2026-11-20T14:00:00Z")), "2026-11-21T01:30:00.000Z");
  // 11:58 VN: còn 2 phút tới 12:00, ít hơn 5 phút chuẩn bị → 20:00
  assert.equal(nextSlot(slots, Date.parse("2026-11-20T04:58:00Z")), "2026-11-20T13:00:00.000Z");
  assert.equal(vnDay(Date.parse("2026-11-20T17:30:00Z")), "2026-11-21");
});

test("giới hạn soạn mỗi ngày: không vượt quá giới hạn kể cả khi gọi dồn", () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE usage_daily (day TEXT PRIMARY KEY, compose_count INTEGER NOT NULL DEFAULT 0)");
  const stmt = db.prepare(QUOTA_SQL);
  const got = [];
  for (let i = 0; i < 5; i++) got.push(stmt.get("2026-11-20", 3)?.compose_count ?? null);
  assert.deepEqual(got, [1, 2, 3, null, null]);
  assert.equal(stmt.get("2026-11-21", 3)?.compose_count, 1, "sang ngày mới đếm lại");
});
