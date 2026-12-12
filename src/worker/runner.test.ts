import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_SETTINGS } from "./rules";
import { publishChannels } from "./runner";
import type { SourceRow } from "./store";

const source: SourceRow = {
  id: 1, url: "https://example.com/bai-viet/x/", title: "T", published_at: "2026-12-01T00:00:00.000Z",
  category: null, origin: "rss", image_url: null, content_text: "x",
};
const v = { fb_text: "a", pin_title: "b", pin_desc: "c", image_alt: "d" };

test("thiếu token: đăng mô phỏng, không gọi mạng, trạng thái ghi đúng", async () => {
  const realFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => { calls++; throw new Error("không được gọi mạng"); }) as typeof fetch;
  try {
    const env = { FB_PAGE_ID: "", FB_PAGE_TOKEN: "", PINTEREST_TOKEN: "", PINTEREST_BOARD_ID: "" } as never;
    const { fields, notes } = await publishChannels(env, DEFAULT_SETTINGS, source, v, 1);
    assert.equal(calls, 0);
    assert.equal(fields.status, "published");
    assert.equal(fields.simulated, 1);
    assert.equal(fields.pin_status, "simulated");
    assert.equal(fields.fb_post_id, undefined);
    assert.ok(notes.every((n) => n.includes("mô phỏng")));
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("kênh tắt thì không mô phỏng", async () => {
  const env = {} as never;
  const settings = { ...DEFAULT_SETTINGS, channels: { facebook: false, pinterest: false } };
  const { fields } = await publishChannels(env, settings, source, v, 1);
  assert.equal(fields.simulated, 0);
  assert.equal(fields.pin_status, "off");
});
