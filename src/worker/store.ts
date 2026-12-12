// Đọc/ghi database cho luồng bài: cài đặt, nhật ký, bài, phiên bản, duyệt.
import type { Env } from "./index";
import { DEFAULT_SETTINGS, type Settings } from "./rules";
import type { ApprovalRow, VariantRow } from "./workflow";

export const nowIso = () => new Date().toISOString();

export async function getSettings(env: Env): Promise<Settings> {
  const row = await env.DB.prepare("SELECT value FROM settings WHERE key = 'content'").first<{ value: string }>();
  if (!row) return DEFAULT_SETTINGS;
  try {
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(row.value) as Partial<Settings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(env: Env, s: Settings) {
  await env.DB.prepare(
    "INSERT INTO settings (key, value, updated_at) VALUES ('content', ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at"
  )
    .bind(JSON.stringify(s), nowIso())
    .run();
}

export async function getKillSwitch(env: Env): Promise<boolean> {
  const row = await env.DB.prepare("SELECT value FROM settings WHERE key = 'kill_switch'").first<{ value: string }>();
  return row?.value === "on";
}

export async function setKillSwitch(env: Env, on: boolean) {
  await env.DB.prepare(
    "INSERT INTO settings (key, value, updated_at) VALUES ('kill_switch', ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at"
  )
    .bind(on ? "on" : "off", nowIso())
    .run();
}

export async function audit(env: Env, jobId: number | null, actor: string, action: string, detail?: string) {
  await env.DB.prepare("INSERT INTO audit (job_id, actor, action, detail, created_at) VALUES (?, ?, ?, ?, ?)")
    .bind(jobId, actor, action, detail ?? null, nowIso())
    .run();
}

export type JobRow = {
  id: number;
  source_id: number;
  status: string;
  needs_legal: number;
  legal_reason: string | null;
  approved_variant_id: number | null;
  scheduled_at: string | null;
  published_at: string | null;
  fb_post_id: string | null;
  fb_permalink: string | null;
  pin_status: string | null;
  pin_id: string | null;
  simulated: number;
  last_error: string | null;
  input_tokens: number;
  output_tokens: number;
  compose_ms: number | null;
  created_at: string;
  updated_at: string;
};

export type SourceRow = {
  id: number;
  url: string;
  title: string;
  published_at: string;
  category: string | null;
  origin: string;
  image_url: string | null;
  content_text: string;
};

export async function getJob(env: Env, id: number) {
  return env.DB.prepare("SELECT * FROM jobs WHERE id = ?").bind(id).first<JobRow>();
}

export async function getSource(env: Env, id: number) {
  return env.DB.prepare("SELECT * FROM sources WHERE id = ?").bind(id).first<SourceRow>();
}

export async function getVariants(env: Env, jobId: number) {
  const { results } = await env.DB.prepare("SELECT * FROM variants WHERE job_id = ? ORDER BY idx").bind(jobId).all<VariantRow & {
    edited: number;
    first_pass: number | null;
    feedback: string | null;
    feedback_reason: string | null;
    updated_at: string;
  }>();
  return results;
}

export async function getApprovals(env: Env, jobId: number) {
  const { results } = await env.DB.prepare("SELECT * FROM approvals WHERE job_id = ? ORDER BY id").bind(jobId).all<ApprovalRow & { id: number }>();
  return results;
}

/** Thu hồi mọi lần duyệt còn hiệu lực của một bài. */
export async function revokeApprovals(env: Env, jobId: number) {
  await env.DB.prepare("UPDATE approvals SET revoked_at = ? WHERE job_id = ? AND revoked_at IS NULL").bind(nowIso(), jobId).run();
}

export async function setJob(env: Env, id: number, fields: Partial<JobRow>) {
  const keys = Object.keys(fields);
  if (!keys.length) return;
  const sql = `UPDATE jobs SET ${keys.map((k) => `${k} = ?`).join(", ")}, updated_at = ? WHERE id = ?`;
  await env.DB.prepare(sql)
    .bind(...keys.map((k) => (fields as Record<string, unknown>)[k] ?? null), nowIso(), id)
    .run();
}
