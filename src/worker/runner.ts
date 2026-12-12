// Robot đăng bài: cron gọi mỗi phút. Chỉ đăng bài đã duyệt, đến giờ, nội dung còn khớp lần duyệt, khi không bật dừng khẩn.
import type { Env } from "./index";
import { facebookReady, pinterestReady, postToFacebook, postToPinterest } from "./publish";
import { withUtm, type Settings } from "./rules";
import { refreshSources } from "./sources";
import { audit, getApprovals, getKillSwitch, getSettings, getSource, getVariants, nowIso, setJob, type JobRow, type SourceRow } from "./store";
import { activeApproval, contentHash, isDue } from "./workflow";

const MAX_PER_RUN = 5;

/**
 * Đăng một bài đã duyệt lên các kênh đang bật. Kênh nào chưa có token thì chạy "mô phỏng":
 * không gọi mạng, không có mã bài hay số liệu, chỉ ghi nhận trạng thái để cả luồng vẫn đi trọn.
 */
export async function publishChannels(
  env: Env,
  settings: Settings,
  source: SourceRow,
  v: { fb_text: string; pin_title: string; pin_desc: string; image_alt: string },
  jobId: number
): Promise<{ fields: Partial<JobRow>; notes: string[] }> {
  const fields: Partial<JobRow> = { status: "published", published_at: nowIso(), last_error: null, simulated: 0 };
  const notes: string[] = [];
  if (settings.channels.facebook) {
    if (facebookReady(env)) {
      const link = withUtm(source.url, "facebook", settings.utm_campaign, jobId);
      const message = `${v.fb_text}\n\n👉 Đọc bài đầy đủ: ${link}${env.DEMO_FOOTER ? `\n\n${env.DEMO_FOOTER}` : ""}`;
      const fb = await postToFacebook(env, message, link);
      fields.fb_post_id = fb.id;
      fields.fb_permalink = fb.permalink;
      notes.push("Facebook: đã đăng");
    } else {
      fields.simulated = 1;
      notes.push("Facebook: đăng mô phỏng (chưa có token, không gửi gì lên Facebook)");
    }
  }
  if (!settings.channels.pinterest) {
    fields.pin_status = "off";
  } else if (!pinterestReady(env)) {
    fields.pin_status = "simulated";
    notes.push("Pinterest: đăng mô phỏng (chưa có token, không gửi gì lên Pinterest)");
  } else if (!source.image_url) {
    fields.pin_status = "prepared";
    notes.push("Pinterest: soạn sẵn, chưa ghim (bài nguồn không có ảnh)");
  } else {
    try {
      fields.pin_id = await postToPinterest(env, {
        title: v.pin_title,
        description: v.pin_desc,
        alt_text: v.image_alt,
        link: withUtm(source.url, "pinterest", settings.utm_campaign, jobId),
        image_url: source.image_url,
      });
      fields.pin_status = "published";
      notes.push("Pinterest: đã ghim");
    } catch (e) {
      fields.pin_status = "failed";
      notes.push(`Pinterest lỗi: ${String(e).slice(0, 150)}`);
    }
  }
  return { fields, notes };
}

export async function runDue(env: Env): Promise<{ published: number; failed: number; paused: boolean }> {
  const kill = await getKillSwitch(env);
  const now = nowIso();
  const { results } = await env.DB.prepare(
    "SELECT * FROM jobs WHERE status = 'scheduled' AND scheduled_at <= ? ORDER BY scheduled_at LIMIT ?"
  )
    .bind(now, MAX_PER_RUN)
    .all<JobRow>();
  if (kill) return { published: 0, failed: 0, paused: results.length > 0 };

  const settings = await getSettings(env);
  let published = 0;
  let failed = 0;
  for (const job of results) {
    if (!isDue(job.status, job.scheduled_at, now, kill)) continue;
    // Giữ chỗ: chỉ một lần chạy được chuyển bài sang "publishing" (tránh đăng trùng).
    const claim = await env.DB.prepare("UPDATE jobs SET status = 'publishing', updated_at = ? WHERE id = ? AND status = 'scheduled'")
      .bind(nowIso(), job.id)
      .run();
    if (!claim.meta.changes) continue;
    try {
      const [source, variants, approvals] = await Promise.all([getSource(env, job.source_id), getVariants(env, job.id), getApprovals(env, job.id)]);
      const v = variants.find((x) => x.id === job.approved_variant_id);
      if (!source || !v) throw new Error("Thiếu bài nguồn hoặc phiên bản đã duyệt.");
      const approval = activeApproval(approvals, v, await contentHash(v));
      if (!approval) throw new Error("Nội dung không còn khớp lần duyệt; đã chặn đăng.");

      const { fields: done, notes } = await publishChannels(env, settings, source, v, job.id);
      await setJob(env, job.id, done);
      await audit(env, job.id, "Robot đăng bài", "Đăng", notes.join("; "));
      published++;
    } catch (e) {
      failed++;
      const msg = String(e instanceof Error ? e.message : e).slice(0, 300);
      await setJob(env, job.id, { status: "failed", last_error: msg });
      await audit(env, job.id, "Robot đăng bài", "Đăng không thành công", msg);
    }
  }
  return { published, failed, paused: false };
}

export async function scheduled(env: Env) {
  await runDue(env);
  await refreshSources(env); // tự bỏ qua nếu vừa làm mới trong vòng 1 giờ
}
