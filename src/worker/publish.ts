// Đăng lên Facebook Page (Graph API) và Pinterest (API v5). Chỉ gọi từ cron, sau khi đã kiểm duyệt.
import type { Env } from "./index";

export type FbResult = { id: string; permalink: string | null };

function graph(env: Env, path: string): string {
  return `https://graph.facebook.com/${env.FB_GRAPH_VERSION}/${path}`;
}

async function fbError(r: Response): Promise<string> {
  try {
    const j = (await r.json()) as { error?: { message?: string; code?: number } };
    return `Facebook ${r.status}: ${j.error?.message ?? "lỗi không rõ"} (mã ${j.error?.code ?? "?"})`;
  } catch {
    return `Facebook ${r.status}`;
  }
}

export function facebookReady(env: Env): boolean {
  return Boolean(env.FB_PAGE_ID && env.FB_PAGE_TOKEN);
}

export async function postToFacebook(env: Env, message: string, link: string): Promise<FbResult> {
  const body = new URLSearchParams({ message, link, access_token: env.FB_PAGE_TOKEN });
  const r = await fetch(graph(env, `${env.FB_PAGE_ID}/feed`), { method: "POST", body });
  if (!r.ok) throw new Error(await fbError(r));
  const { id } = (await r.json()) as { id: string };
  let permalink: string | null = null;
  try {
    const p = await fetch(graph(env, `${id}?fields=permalink_url&access_token=${encodeURIComponent(env.FB_PAGE_TOKEN)}`));
    if (p.ok) permalink = ((await p.json()) as { permalink_url?: string }).permalink_url ?? null;
  } catch {
    /* permalink là phụ, bỏ qua */
  }
  return { id, permalink };
}

export type FbStats = {
  reactions: number | null;
  comments: number | null;
  shares: number | null;
  views: number | null;
  is_published: boolean | null;
  error?: string;
};

/** Số liệu một bài đã đăng. Lỗi (thiếu quyền, chỉ số đã bị Meta bỏ) thì trả null cho chỉ số đó. */
export async function facebookStats(env: Env, postId: string): Promise<FbStats> {
  const token = encodeURIComponent(env.FB_PAGE_TOKEN);
  const out: FbStats = { reactions: null, comments: null, shares: null, views: null, is_published: null };
  try {
    const r = await fetch(
      graph(env, `${postId}?fields=is_published,shares,reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0)&access_token=${token}`)
    );
    if (!r.ok) throw new Error(await fbError(r));
    const j = (await r.json()) as {
      is_published?: boolean;
      shares?: { count: number };
      reactions?: { summary?: { total_count: number } };
      comments?: { summary?: { total_count: number } };
    };
    out.is_published = j.is_published ?? null;
    out.shares = j.shares?.count ?? 0;
    out.reactions = j.reactions?.summary?.total_count ?? 0;
    out.comments = j.comments?.summary?.total_count ?? 0;
  } catch (e) {
    out.error = String(e);
  }
  for (const metric of ["post_media_view", "post_impressions_unique"]) {
    try {
      const r = await fetch(graph(env, `${postId}/insights?metric=${metric}&access_token=${token}`));
      if (!r.ok) continue;
      const j = (await r.json()) as { data?: { values?: { value: number }[] }[] };
      const v = j.data?.[0]?.values?.[0]?.value;
      if (typeof v === "number") {
        out.views = v;
        break;
      }
    } catch {
      /* chỉ số lượt xem là phụ */
    }
  }
  return out;
}

export function pinterestReady(env: Env): boolean {
  return Boolean(env.PINTEREST_TOKEN && env.PINTEREST_BOARD_ID);
}

export async function postToPinterest(
  env: Env,
  pin: { title: string; description: string; alt_text: string; link: string; image_url: string }
): Promise<string> {
  const r = await fetch(`${env.PINTEREST_API_BASE}/v5/pins`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.PINTEREST_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      board_id: env.PINTEREST_BOARD_ID,
      title: pin.title,
      description: pin.description,
      alt_text: pin.alt_text,
      link: pin.link,
      media_source: { source_type: "image_url", url: pin.image_url },
    }),
  });
  if (!r.ok) throw new Error(`Pinterest ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return ((await r.json()) as { id: string }).id;
}
