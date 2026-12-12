// Logic thuần của luồng duyệt và lịch đăng (không đụng database), để kiểm thử được.
import { hasBlocking, type Issue, type VariantText } from "./rules";

export type Role = "marketing" | "legal";
export const ROLE_LABEL: Record<Role, string> = { marketing: "Marketing", legal: "Pháp chế" };

export type AiCheck = {
  verdict: "pass" | "fail";
  summary: string;
  claims: { claim: string; supported: boolean; evidence: string }[];
  mentions_product: boolean;
  health_claim: boolean;
};

export type VariantRow = VariantText & {
  id: number;
  job_id: number;
  idx: number;
  tone: string;
  version: number;
  rule_issues: string;
  ai_check: string | null;
  ai_check_version: number | null;
};

export type ApprovalRow = {
  variant_id: number;
  variant_version: number;
  content_hash: string;
  role: Role;
  approver: string;
  revoked_at: string | null;
  created_at: string;
};

/** Băm nội dung phiên bản: duyệt gắn với đúng chữ đã duyệt; đăng chỉ khi băm vẫn khớp. */
export async function contentHash(v: VariantText): Promise<string> {
  const data = new TextEncoder().encode(JSON.stringify([v.fb_text, v.pin_title, v.pin_desc, v.image_alt]));
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  return [...digest].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function parseIssues(v: Pick<VariantRow, "rule_issues">): Issue[] {
  try {
    return JSON.parse(v.rule_issues) as Issue[];
  } catch {
    return [];
  }
}

export function parseAiCheck(v: Pick<VariantRow, "ai_check" | "ai_check_version" | "version">): AiCheck | null {
  if (!v.ai_check || v.ai_check_version !== v.version) return null; // kết quả cũ không còn giá trị sau khi sửa
  try {
    return JSON.parse(v.ai_check) as AiCheck;
  } catch {
    return null;
  }
}

/** Vai trò tối thiểu: bài nhắc sản phẩm hoặc công dụng cần pháp chế; còn lại marketing là đủ. */
export function requiredRole(needsLegal: boolean): Role {
  return needsLegal ? "legal" : "marketing";
}

export type Gate = { ok: true } | { ok: false; reason: string };

/** Điều kiện để duyệt một phiên bản. */
export function canApprove(v: VariantRow, role: Role, needsLegal: boolean): Gate {
  if (hasBlocking(parseIssues(v))) return { ok: false, reason: "Phiên bản còn lỗi tuân thủ (quy tắc cố định). Sửa trước khi duyệt." };
  const ai = parseAiCheck(v);
  if (!ai) return { ok: false, reason: "Phiên bản chưa được Claude đối chiếu với bài gốc (hoặc đã sửa sau lần đối chiếu)." };
  if (ai.verdict !== "pass") return { ok: false, reason: "Claude phát hiện câu không có trong bài gốc. Sửa hoặc chọn phiên bản khác." };
  if (requiredRole(needsLegal) === "legal" && role !== "legal") {
    return { ok: false, reason: "Bài nhắc sản phẩm hoặc công dụng: cần Pháp chế duyệt." };
  }
  return { ok: true };
}

/** Lần duyệt còn hiệu lực: chưa thu hồi, đúng version và đúng nội dung hiện tại. */
export function activeApproval(approvals: ApprovalRow[], v: VariantRow, currentHash: string): ApprovalRow | null {
  for (let i = approvals.length - 1; i >= 0; i--) {
    const a = approvals[i];
    if (a.revoked_at) continue;
    if (a.variant_id === v.id && a.variant_version === v.version && a.content_hash === currentHash) return a;
  }
  return null;
}

/** Đến giờ đăng chưa. */
export function isDue(status: string, scheduledAt: string | null, nowIso: string, killSwitch: boolean): boolean {
  if (killSwitch) return false;
  if (status !== "scheduled" || !scheduledAt) return false;
  return scheduledAt <= nowIso;
}

const VN_OFFSET_MS = 7 * 3600 * 1000;

/** Ngày theo giờ Việt Nam, dạng YYYY-MM-DD (dùng cho giới hạn soạn mỗi ngày). */
export function vnDay(nowMs: number): string {
  return new Date(nowMs + VN_OFFSET_MS).toISOString().slice(0, 10);
}

/** Khung giờ đăng kế tiếp (giờ Việt Nam) sau thời điểm now, cách ít nhất minLeadMin phút. */
export function nextSlot(slots: string[], nowMs: number, minLeadMin = 5): string {
  const valid = slots.filter((s) => /^\d{2}:\d{2}$/.test(s)).sort();
  const earliest = nowMs + minLeadMin * 60_000;
  const vnNow = new Date(nowMs + VN_OFFSET_MS);
  for (let d = 0; d < 3; d++) {
    for (const s of valid) {
      const [h, m] = s.split(":").map(Number);
      const vn = Date.UTC(vnNow.getUTCFullYear(), vnNow.getUTCMonth(), vnNow.getUTCDate() + d, h, m);
      const utc = vn - VN_OFFSET_MS;
      if (utc >= earliest) return new Date(utc).toISOString();
    }
  }
  return new Date(earliest).toISOString();
}
