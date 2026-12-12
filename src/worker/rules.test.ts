import { test } from "node:test";
import assert from "node:assert/strict";
import { checkVariant, DEFAULT_SETTINGS, findProducts, hasBlocking, withUtm } from "./rules";

const ok = {
  fb_text: "Bạn có hay mỏi mắt? Bài viết dưới đây gợi ý vài thói quen nhỏ. #ExampleBrand",
  pin_title: "Thói quen giúp mắt bớt mỏi",
  pin_desc: "Gợi ý vài thói quen nhỏ cho đôi mắt.",
  image_alt: "Bàn làm việc có laptop và ly nước, ánh sáng dịu.",
};
const S = DEFAULT_SETTINGS;
const SENT = S.mandatory_sentence;

test("bài không nhắc sản phẩm, không từ cấm: không có lỗi chặn", () => {
  assert.equal(hasBlocking(checkVariant(ok, S, false)), false);
});

test("từ cấm bị chặn, không phân biệt hoa thường và khoảng trắng", () => {
  const issues = checkVariant({ ...ok, fb_text: "Sản phẩm giúp  ĐIỀU TRỊ đau khớp" }, S, false);
  assert.ok(issues.some((i) => i.level === "block" && i.message.includes("điều trị")));
});

test("từ cấm khớp theo ranh giới từ (không bắt nhầm trong từ khác)", () => {
  const settings = { ...S, banned_words: ["trị"] };
  assert.equal(hasBlocking(checkVariant({ ...ok, fb_text: "Giá trị dinh dưỡng của rau xanh" }, settings, false)), true, "'giá trị' chứa từ 'trị' đứng riêng");
  assert.equal(hasBlocking(checkVariant({ ...ok, fb_text: "Trịnh trọng mời bạn đọc" }, settings, false)), false);
});

test("bài nhắc sản phẩm phải có câu bắt buộc và cụm TPBVSK", () => {
  const text = "Thực phẩm bảo vệ sức khỏe Omega-3 1000 mg bổ sung dưỡng chất.";
  const missing = checkVariant({ ...ok, fb_text: text }, S, true);
  assert.ok(missing.some((i) => i.level === "block" && i.message.includes("câu bắt buộc")));
  const full = checkVariant({ ...ok, fb_text: `${text}\n${SENT}`, pin_desc: `Omega-3. ${SENT}` }, S, true);
  assert.equal(hasBlocking(full), false);
  const noPhrase = checkVariant({ ...ok, fb_text: `Omega-3 bổ sung dưỡng chất.\n${SENT}` }, S, true);
  assert.ok(noPhrase.some((i) => i.message.includes("Thực phẩm bảo vệ sức khỏe")));
});

test("câu bắt buộc khớp dù khác hoa thường hoặc thiếu dấu chấm cuối", () => {
  const t = `Thực phẩm bảo vệ sức khỏe Siro Vitamin D3 cho trẻ.\n${SENT.toUpperCase().replace(/\.$/, "")}`;
  assert.equal(checkVariant({ ...ok, fb_text: t, pin_desc: `x ${SENT}` }, S, true).some((i) => i.message.includes("câu bắt buộc")), false);
});

test("vượt độ dài và tự chèn link bị chặn", () => {
  assert.ok(hasBlocking(checkVariant({ ...ok, pin_title: "a".repeat(101) }, S, false)));
  assert.ok(hasBlocking(checkVariant({ ...ok, pin_desc: "a".repeat(501) }, S, false)));
  assert.ok(hasBlocking(checkVariant({ ...ok, fb_text: "a".repeat(S.fb_max_chars + 1) }, S, false)));
  assert.ok(hasBlocking(checkVariant({ ...ok, fb_text: "Xem tại https://example.com" }, S, false)));
});

test("phát hiện tên sản phẩm trong bài", () => {
  assert.deepEqual(findProducts("Bổ sung Viên uống Kẽm 15 mg mỗi ngày"), ["Viên uống Kẽm 15 mg"]);
  assert.deepEqual(findProducts("Ăn nhiều rau xanh"), []);
});

test("link gắn mã theo dõi UTM, giữ nguyên đường dẫn", () => {
  const u = new URL(withUtm("https://example.com/bai-viet/", "facebook", "content_robot", 7));
  assert.equal(u.pathname, "/bai-viet/");
  assert.equal(u.searchParams.get("utm_source"), "facebook");
  assert.equal(u.searchParams.get("utm_content"), "job7");
});
