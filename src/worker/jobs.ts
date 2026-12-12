// Các thao tác trên một bài: soạn, đối chiếu, sửa, góp ý, duyệt, đặt lịch, hủy.
import type { Context } from "hono";
import type { Env } from "./index";
import { checkDrafts, ClaudeError, writeDrafts } from "./claude";
import { checkVariant, findProducts, hasBlocking } from "./rules";
import {
  audit,
  getApprovals,
  getJob,
  getSettings,
  getSource,
  getVariants,
  nowIso,
  revokeApprovals,
  setJob,
} from "./store";
import {
  activeApproval,
  canApprove,
  contentHash,
  nextSlot,
  parseAiCheck,
  parseIssues,
  ROLE_LABEL,
  type Role,
  vnDay,
} from "./workflow";

type Ctx = Context<{ Bindings: Env }>;

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, max) : "");
const actorOf = (v: unknown) => clean(v, 60) || "Khách dùng thử";

async function body(c: Ctx): Promise<Record<string, unknown>> {
  try {
    return (await c.req.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** Tăng bộ đếm trong một câu lệnh (không có khe hở giữa đọc và ghi khi nhiều người bấm cùng lúc). */
export const QUOTA_SQL = `INSERT INTO usage_daily (day, compose_count) VALUES (?, 1)
  ON CONFLICT (day) DO UPDATE SET compose_count = compose_count + 1 WHERE compose_count < ?
  RETURNING compose_count`;

/** Tăng bộ đếm soạn trong ngày; trả false nếu đã chạm giới hạn toàn hệ thống. */
async function takeComposeQuota(env: Env): Promise<{ ok: boolean; used: number }> {
  const day = vnDay(Date.now());
  const limit = Number(env.COMPOSE_PER_DAY);
  const row = await env.DB.prepare(QUOTA_SQL)
    .bind(day, limit)
    .first<{ compose_count: number }>();
  if (!row) return { ok: false, used: limit };
  return { ok: true, used: row.compose_count };
}

async function giveBackQuota(env: Env) {
  await env.DB.prepare("UPDATE usage_daily SET compose_count = MAX(compose_count - 1, 0) WHERE day = ?").bind(vnDay(Date.now())).run();
}

// POST /api/jobs { source_id, actor } — Claude soạn 3 phiên bản, chạy quy tắc cố định.
export async function createJob(c: Ctx) {
  const env = c.env;
  const b = await body(c);
  const actor = actorOf(b.actor);
  const source = await getSource(env, Number(b.source_id));
  if (!source) return c.json({ error: "Không tìm thấy bài nguồn." }, 404);

  const quota = await takeComposeQuota(env);
  if (!quota.ok) {
    return c.json({ error: `Đã dùng hết ${env.COMPOSE_PER_DAY} lượt soạn của hôm nay (giới hạn chung của hệ thống). Mời quay lại ngày mai hoặc xem các bài đã soạn.` }, 429);
  }

  const settings = await getSettings(env);
  const t0 = Date.now();
  let result;
  try {
    result = await writeDrafts(env, settings, source);
  } catch (e) {
    await giveBackQuota(env);
    console.error("writeDrafts", e);
    const msg = e instanceof ClaudeError ? e.message : "Gọi Claude không thành công, vui lòng thử lại.";
    return c.json({ error: msg }, 502);
  }
  const { out, usage } = result;
  const composeMs = Date.now() - t0;

  const products = findProducts(out.variants.map((v) => v.fb_text + " " + v.pin_desc).join(" "));
  const mentionsProduct = out.mentions_product || products.length > 0;
  const needsLegal = mentionsProduct || out.health_claim || out.topic_type !== "event";
  const legalReason = mentionsProduct
    ? `Nhắc sản phẩm${products.length ? ": " + products.join(", ") : ""}`
    : out.health_claim
      ? "Nói về tác dụng sức khỏe"
      : out.topic_type === "health"
        ? "Bài kiến thức sức khỏe"
        : null;

  const now = nowIso();
  const job = await env.DB.prepare(
    `INSERT INTO jobs (source_id, status, needs_legal, legal_reason, pin_status, input_tokens, output_tokens, compose_ms, created_at, updated_at)
     VALUES (?, 'drafted', ?, ?, NULL, ?, ?, ?, ?, ?) RETURNING id`
  )
    .bind(source.id, needsLegal ? 1 : 0, legalReason, usage.input_tokens, usage.output_tokens, composeMs, now, now)
    .first<{ id: number }>();
  const jobId = job!.id;

  const stmt = env.DB.prepare(
    `INSERT INTO variants (job_id, idx, tone, fb_text, pin_title, pin_desc, image_alt, rule_issues, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  await env.DB.batch(
    out.variants.map((v, i) =>
      stmt.bind(jobId, i + 1, v.tone, v.fb_text, v.pin_title, v.pin_desc, v.image_alt, JSON.stringify(checkVariant(v, settings, mentionsProduct)), now)
    )
  );
  await audit(env, jobId, actor, "Soạn nháp", `Claude soạn ${out.variants.length} phiên bản trong ${(composeMs / 1000).toFixed(0)} giây`);
  return c.json({ id: jobId, used_today: quota.used });
}

// POST /api/jobs/:id/check { variant_ids? } — Claude đối chiếu các phiên bản chưa được kiểm với bài gốc.
export async function checkJob(c: Ctx) {
  const env = c.env;
  const jobId = Number(c.req.param("id"));
  const b = await body(c);
  const job = await getJob(env, jobId);
  if (!job) return c.json({ error: "Không tìm thấy bài." }, 404);
  const source = (await getSource(env, job.source_id))!;
  const variants = await getVariants(env, jobId);
  const wanted = Array.isArray(b.variant_ids) ? (b.variant_ids as unknown[]).map(Number) : null;
  const todo = variants.filter((v) => (wanted ? wanted.includes(v.id) : v.ai_check_version !== v.version));
  if (!todo.length) return c.json({ ok: true, checked: 0 });

  let result;
  try {
    result = await checkDrafts(env, source, todo);
  } catch (e) {
    console.error("checkDrafts", e);
    return c.json({ error: e instanceof ClaudeError ? e.message : "Gọi Claude không thành công, vui lòng thử lại." }, 502);
  }
  const settings = await getSettings(env);
  let needsLegal = job.needs_legal === 1;
  let legalReason = job.legal_reason;
  const updates: D1PreparedStatement[] = [];
  for (const v of todo) {
    const r = result.out.results.find((x) => x.id === v.id);
    if (!r) continue;
    if ((r.mentions_product || r.health_claim) && !needsLegal) {
      needsLegal = true;
      legalReason = r.mentions_product ? "Nhắc sản phẩm (Claude phát hiện)" : "Nói về tác dụng sức khỏe (Claude phát hiện)";
    }
    // Bài nhắc sản phẩm: chạy lại quy tắc với yêu cầu câu bắt buộc.
    const issues = checkVariant(v, settings, r.mentions_product || findProducts(v.fb_text + " " + v.pin_desc).length > 0);
    const aiPass = r.verdict === "pass";
    const firstPass = v.version === 1 && v.first_pass === null ? (aiPass && !hasBlocking(issues) ? 1 : 0) : v.first_pass;
    updates.push(
      env.DB.prepare(
        "UPDATE variants SET ai_check = ?, ai_check_version = ?, rule_issues = ?, first_pass = ?, updated_at = ? WHERE id = ? AND version = ?"
      ).bind(
        JSON.stringify({ verdict: r.verdict, summary: r.summary, claims: r.claims, mentions_product: r.mentions_product, health_claim: r.health_claim }),
        v.version,
        JSON.stringify(issues),
        firstPass,
        nowIso(),
        v.id,
        v.version
      )
    );
  }
  if (updates.length) await env.DB.batch(updates);
  await setJob(env, jobId, {
    needs_legal: needsLegal ? 1 : 0,
    legal_reason: legalReason,
    input_tokens: job.input_tokens + result.usage.input_tokens,
    output_tokens: job.output_tokens + result.usage.output_tokens,
  });
  const passed = result.out.results.filter((r) => r.verdict === "pass").length;
  await audit(env, jobId, "Claude", "Đối chiếu với bài gốc", `${passed}/${todo.length} phiên bản đạt` + (passed === todo.length ? " (mọi câu đều có căn cứ trong bài gốc)" : " (có câu không có căn cứ trong bài gốc, cần sửa)"));
  return c.json({ ok: true, checked: todo.length });
}

// PUT /api/jobs/:id/variants/:vid — sửa nội dung; nếu phiên bản đang được duyệt thì hủy duyệt và lịch.
export async function editVariant(c: Ctx) {
  const env = c.env;
  const jobId = Number(c.req.param("id"));
  const vid = Number(c.req.param("vid"));
  const b = await body(c);
  const actor = actorOf(b.actor);
  const job = await getJob(env, jobId);
  if (!job) return c.json({ error: "Không tìm thấy bài." }, 404);
  if (["publishing", "published"].includes(job.status)) return c.json({ error: "Bài đã đăng, không sửa được." }, 409);
  const v = (await getVariants(env, jobId)).find((x) => x.id === vid);
  if (!v) return c.json({ error: "Không tìm thấy phiên bản." }, 404);

  const next = {
    fb_text: clean(b.fb_text, 5000),
    pin_title: clean(b.pin_title, 300),
    pin_desc: clean(b.pin_desc, 1500),
    image_alt: clean(b.image_alt, 1500),
  };
  if (next.fb_text === v.fb_text && next.pin_title === v.pin_title && next.pin_desc === v.pin_desc && next.image_alt === v.image_alt) {
    return c.json({ ok: true, unchanged: true });
  }
  const settings = await getSettings(env);
  const lastAi = v.ai_check ? (JSON.parse(v.ai_check) as { mentions_product?: boolean }) : null;
  const mentions = Boolean(lastAi?.mentions_product) || findProducts(next.fb_text + " " + next.pin_desc).length > 0;
  const issues = checkVariant(next, settings, mentions);
  await env.DB.prepare(
    `UPDATE variants SET fb_text = ?, pin_title = ?, pin_desc = ?, image_alt = ?, version = version + 1, edited = 1,
       rule_issues = ?, updated_at = ? WHERE id = ?`
  )
    .bind(next.fb_text, next.pin_title, next.pin_desc, next.image_alt, JSON.stringify(issues), nowIso(), vid)
    .run();

  let note = `Sửa phiên bản ${v.idx} (lần sửa thứ ${v.version})`;
  if (job.approved_variant_id === vid && ["approved", "scheduled", "failed"].includes(job.status)) {
    await revokeApprovals(env, jobId);
    await setJob(env, jobId, { status: "drafted", approved_variant_id: null, scheduled_at: null });
    note += ". Bản đã duyệt bị thay đổi nên lần duyệt và lịch đăng bị hủy, cần duyệt lại";
  }
  await audit(env, jobId, actor, "Sửa nội dung", note);
  return c.json({ ok: true, issues });
}

// POST /api/jobs/:id/variants/:vid/feedback { feedback: good|bad, reason }
export async function feedbackVariant(c: Ctx) {
  const env = c.env;
  const jobId = Number(c.req.param("id"));
  const vid = Number(c.req.param("vid"));
  const b = await body(c);
  const fb = b.feedback === "good" || b.feedback === "bad" ? b.feedback : null;
  if (!fb) return c.json({ error: "Chọn Đạt hoặc Chưa đạt." }, 400);
  const reason = clean(b.reason, 500);
  if (fb === "bad" && !reason) return c.json({ error: "Ghi lý do chưa đạt để đội vận hành chỉnh câu lệnh." }, 400);
  const r = await env.DB.prepare("UPDATE variants SET feedback = ?, feedback_reason = ? WHERE id = ? AND job_id = ?").bind(fb, reason || null, vid, jobId).run();
  if (!r.meta.changes) return c.json({ error: "Không tìm thấy phiên bản." }, 404);
  await audit(env, jobId, actorOf(b.actor), "Góp ý bản nháp", `${fb === "good" ? "Đạt" : "Chưa đạt"}${reason ? ": " + reason : ""}`);
  return c.json({ ok: true });
}

// POST /api/jobs/:id/approve { variant_id, role, approver }
export async function approveJob(c: Ctx) {
  const env = c.env;
  const jobId = Number(c.req.param("id"));
  const b = await body(c);
  const role: Role | null = b.role === "legal" || b.role === "marketing" ? b.role : null;
  const approver = clean(b.approver, 60);
  if (!role || !approver) return c.json({ error: "Chọn vai trò và ghi tên người duyệt." }, 400);
  const job = await getJob(env, jobId);
  if (!job) return c.json({ error: "Không tìm thấy bài." }, 404);
  if (!["drafted", "approved", "failed"].includes(job.status)) return c.json({ error: "Bài đang ở trạng thái không duyệt được." }, 409);
  const v = (await getVariants(env, jobId)).find((x) => x.id === Number(b.variant_id));
  if (!v) return c.json({ error: "Không tìm thấy phiên bản." }, 404);

  const gate = canApprove(v, role, job.needs_legal === 1);
  if (!gate.ok) return c.json({ error: gate.reason }, 409);

  await revokeApprovals(env, jobId);
  const hash = await contentHash(v);
  await env.DB.prepare(
    "INSERT INTO approvals (job_id, variant_id, variant_version, content_hash, role, approver, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  )
    .bind(jobId, v.id, v.version, hash, role, approver, nowIso())
    .run();
  await setJob(env, jobId, { status: "approved", approved_variant_id: v.id, scheduled_at: null, last_error: null });
  await audit(env, jobId, approver, "Duyệt", `${ROLE_LABEL[role]} duyệt phiên bản ${v.idx} (lần sửa ${v.version - 1}), mã nội dung ${hash.slice(0, 8)}`);
  return c.json({ ok: true });
}

// POST /api/jobs/:id/revoke — rút lại duyệt (cũng hủy lịch).
export async function revokeJob(c: Ctx) {
  const env = c.env;
  const jobId = Number(c.req.param("id"));
  const b = await body(c);
  const job = await getJob(env, jobId);
  if (!job) return c.json({ error: "Không tìm thấy bài." }, 404);
  if (!["approved", "scheduled", "failed"].includes(job.status)) return c.json({ error: "Bài chưa được duyệt." }, 409);
  await revokeApprovals(env, jobId);
  await setJob(env, jobId, { status: "drafted", approved_variant_id: null, scheduled_at: null });
  await audit(env, jobId, actorOf(b.actor), "Rút lại duyệt", "Lịch đăng (nếu có) bị hủy");
  return c.json({ ok: true });
}

// POST /api/jobs/:id/schedule { when: "now" | "next" | ISO }
export async function scheduleJob(c: Ctx) {
  const env = c.env;
  const jobId = Number(c.req.param("id"));
  const b = await body(c);
  const job = await getJob(env, jobId);
  if (!job) return c.json({ error: "Không tìm thấy bài." }, 404);
  if (!["approved", "scheduled", "failed"].includes(job.status) || !job.approved_variant_id) {
    return c.json({ error: "Chỉ đặt lịch cho bài đã duyệt." }, 409);
  }
  const v = (await getVariants(env, jobId)).find((x) => x.id === job.approved_variant_id)!;
  if (!activeApproval(await getApprovals(env, jobId), v, await contentHash(v))) {
    return c.json({ error: "Lần duyệt không còn hiệu lực (nội dung đã đổi). Cần duyệt lại." }, 409);
  }
  const now = Date.now();
  let at: string;
  if (b.when === "now") at = new Date(now).toISOString();
  else if (b.when === "next") at = nextSlot((await getSettings(env)).post_slots, now);
  else {
    const t = Date.parse(String(b.when));
    if (!Number.isFinite(t)) return c.json({ error: "Thời gian không hợp lệ." }, 400);
    if (t > now + 14 * 86400_000) return c.json({ error: "Chỉ cho đặt lịch trong 14 ngày tới." }, 400);
    at = new Date(Math.max(t, now)).toISOString();
  }
  await setJob(env, jobId, { status: "scheduled", scheduled_at: at, last_error: null });
  await audit(env, jobId, actorOf(b.actor), "Đặt lịch đăng", at);
  return c.json({ ok: true, scheduled_at: at });
}

// POST /api/jobs/:id/cancel
export async function cancelJob(c: Ctx) {
  const env = c.env;
  const jobId = Number(c.req.param("id"));
  const b = await body(c);
  const job = await getJob(env, jobId);
  if (!job) return c.json({ error: "Không tìm thấy bài." }, 404);
  if (["publishing", "published", "cancelled"].includes(job.status)) return c.json({ error: "Không hủy được ở trạng thái này." }, 409);
  await revokeApprovals(env, jobId);
  await setJob(env, jobId, { status: "cancelled", scheduled_at: null });
  await audit(env, jobId, actorOf(b.actor), "Hủy bài");
  return c.json({ ok: true });
}

/** Chi tiết một bài cho trang làm việc. */
export async function jobDetail(c: Ctx) {
  const env = c.env;
  const jobId = Number(c.req.param("id"));
  const job = await getJob(env, jobId);
  if (!job) return c.json({ error: "Không tìm thấy bài." }, 404);
  const [source, variants, approvals, auditRows] = await Promise.all([
    getSource(env, job.source_id),
    getVariants(env, jobId),
    getApprovals(env, jobId),
    env.DB.prepare("SELECT actor, action, detail, created_at FROM audit WHERE job_id = ? ORDER BY id").bind(jobId).all(),
  ]);
  const out = [];
  for (const v of variants) {
    const hash = await contentHash(v);
    const active = activeApproval(approvals, v, hash);
    out.push({
      id: v.id,
      idx: v.idx,
      tone: v.tone,
      fb_text: v.fb_text,
      pin_title: v.pin_title,
      pin_desc: v.pin_desc,
      image_alt: v.image_alt,
      version: v.version,
      edited: v.edited === 1,
      issues: parseIssues(v),
      ai_check: parseAiCheck(v),
      ai_stale: Boolean(v.ai_check) && v.ai_check_version !== v.version,
      feedback: v.feedback,
      feedback_reason: v.feedback_reason,
      approved: active ? { role: active.role, approver: active.approver, at: active.created_at } : null,
    });
  }
  return c.json({
    job,
    source,
    variants: out,
    approvals: approvals.map((a) => ({ ...a, content_hash: a.content_hash.slice(0, 8) })),
    audit: auditRows.results,
  });
}
