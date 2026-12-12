// Báo cáo: chỉ số của luồng (tốc độ, chất lượng bản nháp, chi phí) và số liệu Facebook của bài đã đăng.
import type { Context } from "hono";
import type { Env } from "./index";
import { costVnd } from "./claude";
import { facebookReady, facebookStats } from "./publish";
import { vnDay } from "./workflow";

type Ctx = Context<{ Bindings: Env }>;

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export async function getReport(c: Ctx) {
  const env = c.env;
  const [byStatus, timing, variantStats, tokens, usage, approvals, recent] = await Promise.all([
    env.DB.prepare("SELECT status, COUNT(*) AS n FROM jobs GROUP BY status").all<{ status: string; n: number }>(),
    env.DB.prepare(
      `SELECT j.created_at, j.published_at, j.compose_ms, s.published_at AS web_at, s.origin
       FROM jobs j JOIN sources s ON s.id = j.source_id WHERE j.status = 'published'`
    ).all<{ created_at: string; published_at: string; compose_ms: number | null; web_at: string; origin: string }>(),
    env.DB.prepare(
      `SELECT COUNT(*) AS total,
        SUM(CASE WHEN first_pass IS NOT NULL THEN 1 ELSE 0 END) AS checked,
        SUM(CASE WHEN first_pass = 1 THEN 1 ELSE 0 END) AS first_pass,
        SUM(CASE WHEN feedback IS NOT NULL THEN 1 ELSE 0 END) AS rated,
        SUM(CASE WHEN feedback = 'good' THEN 1 ELSE 0 END) AS good,
        SUM(edited) AS edited
       FROM variants`
    ).first<{ total: number; checked: number; first_pass: number; rated: number; good: number; edited: number }>(),
    env.DB.prepare("SELECT COUNT(*) AS jobs, SUM(input_tokens) AS i, SUM(output_tokens) AS o FROM jobs").first<{ jobs: number; i: number; o: number }>(),
    env.DB.prepare("SELECT compose_count FROM usage_daily WHERE day = ?").bind(vnDay(Date.now())).first<{ compose_count: number }>(),
    env.DB.prepare("SELECT role, COUNT(*) AS n FROM approvals GROUP BY role").all<{ role: string; n: number }>(),
    env.DB.prepare(
      `SELECT j.id, j.fb_post_id, j.fb_permalink, j.simulated, j.published_at, j.pin_status, s.title
       FROM jobs j JOIN sources s ON s.id = j.source_id
       WHERE j.status = 'published' ORDER BY j.published_at DESC LIMIT 8`
    ).all<{ id: number; fb_post_id: string | null; fb_permalink: string | null; simulated: number; published_at: string; pin_status: string | null; title: string }>(),
  ]);

  const flowMin = timing.results.map((r) => (Date.parse(r.published_at) - Date.parse(r.created_at)) / 60_000);
  const webToFbHours = timing.results
    .filter((r) => r.origin === "rss" && Date.parse(r.published_at) - Date.parse(r.web_at) < 7 * 86_400_000)
    .map((r) => (Date.parse(r.published_at) - Date.parse(r.web_at)) / 3_600_000);
  const composeSec = timing.results.flatMap((r) => (r.compose_ms ? [r.compose_ms / 1000] : []));

  const posts = await Promise.all(
    recent.results.map(async (p) => ({
      ...p,
      stats: p.fb_post_id && facebookReady(env) ? await facebookStats(env, p.fb_post_id) : null,
    }))
  );

  const usdVnd = Number(env.USD_VND);
  const totalCost = costVnd({ input_tokens: tokens?.i ?? 0, output_tokens: tokens?.o ?? 0 }, usdVnd);
  return c.json({
    by_status: Object.fromEntries(byStatus.results.map((r) => [r.status, r.n])),
    flow: {
      median_create_to_publish_min: median(flowMin),
      median_web_to_facebook_hours: median(webToFbHours),
      median_compose_sec: median(composeSec),
    },
    quality: {
      variants: variantStats?.total ?? 0,
      checked: variantStats?.checked ?? 0,
      first_pass: variantStats?.first_pass ?? 0,
      rated: variantStats?.rated ?? 0,
      good: variantStats?.good ?? 0,
      edited: variantStats?.edited ?? 0,
    },
    approvals: Object.fromEntries(approvals.results.map((r) => [r.role, r.n])),
    cost: {
      jobs: tokens?.jobs ?? 0,
      total_vnd: totalCost,
      per_job_vnd: tokens?.jobs ? Math.round(totalCost / tokens.jobs) : null,
    },
    usage_today: { used: usage?.compose_count ?? 0, limit: Number(env.COMPOSE_PER_DAY) },
    posts,
  });
}
