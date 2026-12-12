import assert from "node:assert/strict";
import { test } from "node:test";
import { SAMPLE_SOURCES } from "./data/sample-articles";
import { parseRss, readSourceConfig } from "./sources";

test("chế độ sample đọc ra đủ 8 bài, đủ trường", () => {
  assert.deepEqual(readSourceConfig({ SOURCE_MODE: "sample", SOURCE_SITE_URL: "", SOURCE_ARCHIVE_CATEGORY: "" }), { mode: "sample" });
  assert.equal(SAMPLE_SOURCES.length, 8);
  assert.equal(new Set(SAMPLE_SOURCES.map((s) => s.id)).size, 8);
  for (const s of SAMPLE_SOURCES) {
    assert.ok(s.title && s.category && s.url.startsWith("https://example.com/bai-viet/"));
    assert.ok(!Number.isNaN(Date.parse(s.published_at)));
    const words = s.content_text.split(/\s+/).length;
    assert.ok(words >= 300 && words <= 600, `${s.title}: ${words} chữ`);
  }
});

test("chế độ không hợp lệ báo lỗi rõ", () => {
  const base = { SOURCE_SITE_URL: "", SOURCE_ARCHIVE_CATEGORY: "" };
  assert.throws(() => readSourceConfig({ ...base, SOURCE_MODE: "rss" }), /không hợp lệ/);
  assert.throws(() => readSourceConfig({ ...base, SOURCE_MODE: "wordpress" }), /SOURCE_SITE_URL/);
  assert.throws(() => readSourceConfig({ SOURCE_MODE: "wordpress", SOURCE_SITE_URL: "https://a.vn", SOURCE_ARCHIVE_CATEGORY: "abc" }), /SOURCE_ARCHIVE_CATEGORY/);
  assert.deepEqual(readSourceConfig({ SOURCE_MODE: "wordpress", SOURCE_SITE_URL: "https://a.vn/", SOURCE_ARCHIVE_CATEGORY: "" }), {
    mode: "wordpress",
    site: "https://a.vn",
    archiveCategory: null,
  });
});

test("parseRss chỉ nhận bài thuộc đúng website", () => {
  const item = (link: string) =>
    `<item><title>T</title><link>${link}</link><guid>${link}?p=5</guid><pubDate>Mon, 01 Dec 2026 03:00:00 +0000</pubDate><category>K</category><description>${"nội dung ".repeat(40)}</description></item>`;
  const xml = `<rss><channel>${item("https://a.vn/x")}${item("https://khac.vn/y")}</channel></rss>`;
  assert.equal(parseRss(xml, "https://a.vn").length, 1);
});
