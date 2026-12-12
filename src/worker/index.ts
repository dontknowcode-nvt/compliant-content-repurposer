// Định tuyến của Worker. File tĩnh (src/public) do Cloudflare phục vụ; Worker nhận /api/* và cron.
import { Hono, type Context } from "hono";
import { handleLogin, handleLogout, isLoggedIn, requireLogin } from "./auth";
import {
  approveJob,
  cancelJob,
  checkJob,
  createJob,
  editVariant,
  feedbackVariant,
  jobDetail,
  revokeJob,
  scheduleJob,
} from "./jobs";
import { facebookReady, pinterestReady } from "./publish";
import { getReport } from "./report";
import { DEFAULT_SETTINGS, type Settings } from "./rules";
import { scheduled } from "./runner";
import { refreshSources } from "./sources";
import { audit, getKillSwitch, getSettings, saveSettings, setKillSwitch } from "./store";
import { vnDay } from "./workflow";

export type Env = {
  DB: D1Database;
  // Cấu hình chung (wrangler.toml, mục [vars])
  MODEL: string;
  COMPOSE_PER_DAY: number;
  USD_VND: number;
  SESSION_HOURS: number;
  LOGIN_MAX_FAILS: number;
  LOGIN_LOCK_MIN: number;
  FB_GRAPH_VERSION: string;
  FB_PAGE_URL: string;
  PINTEREST_API_BASE: string;
  PINTEREST_BOARD_URL: string;
  DEMO_FOOTER: string;
  BRAND_NAME: string;
  SOURCE_MODE: string;
  SOURCE_SITE_URL: string;
  SOURCE_ARCHIVE_CATEGORY: string;
  // Bí mật (.dev.vars trên máy, wrangler secret trên Cloudflare)
  ANTHROPIC_API_KEY: string;
  DEMO_PASSWORD: string;
  SESSION_SECRET: string;
  IP_SALT: string;
  FB_PAGE_ID: string;
  FB_PAGE_TOKEN: string;
  PINTEREST_TOKEN: string;
  PINTEREST_BOARD_ID: string;
};

type Ctx = Context<{ Bindings: Env }>;
const app = new Hono<{ Bindings: Env }>();

// Trạng thái chung cho thanh trên cùng.
app.get("/api/state", async (c) => {
  const env = c.env;
  const [loggedIn, kill, usage, settings] = await Promise.all([
    isLoggedIn(c),
    getKillSwitch(env),
    env.DB.prepare("SELECT compose_count FROM usage_daily WHERE day = ?").bind(vnDay(Date.now())).first<{ compose_count: number }>(),
    getSettings(env),
  ]);
  return c.json({
    logged_in: loggedIn,
    kill_switch: kill,
    usage_today: usage?.compose_count ?? 0,
    compose_limit: Number(env.COMPOSE_PER_DAY),
    facebook: { ready: facebookReady(env), enabled: settings.channels.facebook, page_url: env.FB_PAGE_URL || null },
    pinterest: { ready: pinterestReady(env), enabled: settings.channels.pinterest, board_url: env.PINTEREST_BOARD_URL || null },
    model: env.MODEL,
    brand: env.BRAND_NAME || "Example Brand",
  });
});

// Bài nguồn, kèm bài xử lý gần nhất của mỗi bài nguồn.
app.get("/api/sources", async (c) => {
  const env = c.env;
  const refresh = await refreshSources(env);
  const { results } = await env.DB.prepare(
    `SELECT s.id, s.url, s.title, s.published_at, s.category, s.origin, s.image_url,
       substr(s.content_text, 1, 260) AS excerpt, length(s.content_text) AS chars,
       (SELECT id FROM jobs j WHERE j.source_id = s.id ORDER BY j.id DESC LIMIT 1) AS job_id,
       (SELECT status FROM jobs j WHERE j.source_id = s.id ORDER BY j.id DESC LIMIT 1) AS job_status,
       (SELECT simulated FROM jobs j WHERE j.source_id = s.id ORDER BY j.id DESC LIMIT 1) AS job_simulated
     FROM sources s ORDER BY s.origin DESC, s.published_at DESC`
  ).all();
  return c.json({ sources: results, refresh_error: refresh.error ?? null });
});

app.get("/api/jobs", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT j.id, j.status, j.needs_legal, j.legal_reason, j.scheduled_at, j.published_at, j.fb_permalink, j.pin_status,
       j.last_error, j.simulated, j.created_at, j.updated_at, s.title, s.url, s.origin
     FROM jobs j JOIN sources s ON s.id = j.source_id ORDER BY j.id DESC LIMIT 100`
  ).all();
  return c.json({ jobs: results });
});
app.get("/api/jobs/:id", jobDetail);
app.get("/api/report", getReport);
app.get("/api/settings", async (c) => c.json({ settings: await getSettings(c.env), defaults: DEFAULT_SETTINGS }));

// Đăng nhập bằng mật khẩu dùng chung.
app.post("/api/login", handleLogin);
app.post("/api/logout", handleLogout);

// Mọi thao tác ghi cần đăng nhập.
const write = new Hono<{ Bindings: Env }>();
write.post("/jobs", requireLogin, createJob);
write.post("/jobs/:id/check", requireLogin, checkJob);
write.put("/jobs/:id/variants/:vid", requireLogin, editVariant);
write.post("/jobs/:id/variants/:vid/feedback", requireLogin, feedbackVariant);
write.post("/jobs/:id/approve", requireLogin, approveJob);
write.post("/jobs/:id/revoke", requireLogin, revokeJob);
write.post("/jobs/:id/schedule", requireLogin, scheduleJob);
write.post("/jobs/:id/cancel", requireLogin, cancelJob);
write.post("/kill-switch", requireLogin, async (c: Ctx) => {
  const b = (await c.req.json().catch(() => ({}))) as { on?: unknown; actor?: unknown };
  const on = b.on === true;
  await setKillSwitch(c.env, on);
  await audit(c.env, null, typeof b.actor === "string" && b.actor ? b.actor.slice(0, 60) : "Khách dùng thử", on ? "Bật dừng khẩn" : "Tắt dừng khẩn");
  return c.json({ ok: true, kill_switch: on });
});
write.put("/settings", requireLogin, async (c: Ctx) => {
  const b = (await c.req.json().catch(() => ({}))) as Partial<Settings> & { actor?: string };
  const cur = await getSettings(c.env);
  const str = (v: unknown, max: number, fallback: string) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : fallback);
  const next: Settings = {
    brand_voice: str(b.brand_voice, 2000, cur.brand_voice),
    examples: str(b.examples, 4000, cur.examples),
    banned_words: Array.isArray(b.banned_words)
      ? b.banned_words.filter((w): w is string => typeof w === "string" && w.trim().length > 0).map((w) => w.trim().slice(0, 60)).slice(0, 80)
      : cur.banned_words,
    mandatory_sentence: str(b.mandatory_sentence, 300, cur.mandatory_sentence),
    product_phrase: str(b.product_phrase, 100, cur.product_phrase),
    fb_max_chars: Number.isFinite(Number(b.fb_max_chars)) ? Math.min(3000, Math.max(200, Math.round(Number(b.fb_max_chars)))) : cur.fb_max_chars,
    post_slots: Array.isArray(b.post_slots) ? b.post_slots.filter((s): s is string => typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s)).slice(0, 8) : cur.post_slots,
    channels: {
      facebook: typeof b.channels?.facebook === "boolean" ? b.channels.facebook : cur.channels.facebook,
      pinterest: typeof b.channels?.pinterest === "boolean" ? b.channels.pinterest : cur.channels.pinterest,
    },
    utm_campaign: str(b.utm_campaign, 60, cur.utm_campaign).replace(/[^a-z0-9_-]/gi, "_"),
  };
  if (!next.post_slots.length) next.post_slots = cur.post_slots;
  await saveSettings(c.env, next);
  await audit(c.env, null, typeof b.actor === "string" && b.actor ? b.actor.slice(0, 60) : "Khách dùng thử", "Đổi cài đặt");
  return c.json({ ok: true, settings: next });
});
write.post("/settings/reset", requireLogin, async (c: Ctx) => {
  await saveSettings(c.env, DEFAULT_SETTINGS);
  await audit(c.env, null, "Khách dùng thử", "Khôi phục cài đặt mặc định");
  return c.json({ ok: true, settings: DEFAULT_SETTINGS });
});
app.route("/api", write);

// Nhật ký chung (cài đặt, dừng khẩn).
app.get("/api/audit", async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT a.job_id, a.actor, a.action, a.detail, a.created_at FROM audit a ORDER BY a.id DESC LIMIT 60"
  ).all();
  return c.json({ audit: results });
});

app.notFound((c) => c.json({ error: "not_found" }, 404));
app.onError((err, c) => {
  console.error(err);
  return c.json({ error: "Lỗi máy chủ, vui lòng thử lại." }, 500);
});

export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(scheduled(env));
  },
} satisfies ExportedHandler<Env>;
