// Đọc bài nguồn (chỉ đọc). Hai chế độ, chọn bằng SOURCE_MODE trong wrangler.toml:
//   sample    : 8 bài mẫu có sẵn trong mã nguồn (mặc định, chạy không cần website);
//   wordpress : RSS cho bài mới, WordPress REST cho kho bài cũ của SOURCE_SITE_URL.
import type { Env } from "./index";
import { SAMPLE_SOURCES } from "./data/sample-articles";

const UA = "CompliantContentRepurposer/0.1 (read-only)";
const REFRESH_MIN = 60;

export type SourceConfig =
  | { mode: "sample" }
  | { mode: "wordpress"; site: string; archiveCategory: number | null };

/** Đọc cấu hình nguồn bài từ biến môi trường; giá trị không hợp lệ thì báo lỗi rõ ràng. */
export function readSourceConfig(env: Pick<Env, "SOURCE_MODE" | "SOURCE_SITE_URL" | "SOURCE_ARCHIVE_CATEGORY">): SourceConfig {
  const mode = String(env.SOURCE_MODE ?? "sample").trim() || "sample";
  if (mode === "sample") return { mode };
  if (mode !== "wordpress") throw new Error(`SOURCE_MODE="${mode}" không hợp lệ: chỉ nhận "sample" hoặc "wordpress".`);
  const raw = String(env.SOURCE_SITE_URL ?? "").trim();
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("SOURCE_MODE=wordpress cần SOURCE_SITE_URL là địa chỉ website đầy đủ, ví dụ https://congty.vn");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("SOURCE_SITE_URL phải bắt đầu bằng http:// hoặc https://");
  const cat = String(env.SOURCE_ARCHIVE_CATEGORY ?? "").trim();
  const archiveCategory = cat === "" ? null : Number(cat);
  if (archiveCategory !== null && (!Number.isInteger(archiveCategory) || archiveCategory <= 0)) {
    throw new Error("SOURCE_ARCHIVE_CATEGORY phải là mã chuyên mục WordPress (số nguyên dương) hoặc để trống.");
  }
  return { mode, site: url.origin, archiveCategory };
}

export type Source = {
  id: number;
  url: string;
  title: string;
  published_at: string;
  category: string | null;
  origin: "rss" | "archive";
  image_url: string | null;
  content_text: string;
};

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}

/** HTML → văn bản thuần, giữ xuống dòng theo đoạn và dòng bảng. */
export function htmlToText(html: string): string {
  const text = html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<\/(p|h[1-6]|li|tr|div|blockquote)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/t[dh]>/gi, " | ")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<[^>]+>/g, "");
  return decodeEntities(text)
    .split("\n")
    .map((l) => l.replace(/[ \t ]+/g, " ").replace(/\s*\|\s*$/, "").trim())
    .filter(Boolean)
    .join("\n");
}

function tag(item: string, name: string): string {
  const m = item.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`));
  if (!m) return "";
  return m[1].replace(/^<!\[CDATA\[/, "").replace(/\]\]>$/, "").trim();
}

export function parseRss(xml: string, site: string): Omit<Source, "image_url">[] {
  const items = xml.split("<item>").slice(1).map((s) => s.split("</item>")[0]);
  return items
    .map((it) => {
      const guid = tag(it, "guid");
      const id = Number(guid.match(/[?&]p=(\d+)/)?.[1] ?? 0);
      return {
        id,
        url: tag(it, "link"),
        title: decodeEntities(tag(it, "title")).trim(),
        published_at: new Date(tag(it, "pubDate")).toISOString(),
        category: decodeEntities(tag(it, "category")) || null,
        origin: "rss" as const,
        content_text: htmlToText(tag(it, "content:encoded") || tag(it, "description")),
      };
    })
    .filter((s) => s.id > 0 && s.url.startsWith(site) && s.content_text.length > 200);
}

type WpPost = {
  id: number;
  link: string;
  date_gmt: string;
  title: { rendered: string };
  content: { rendered: string };
  _embedded?: { "wp:featuredmedia"?: { source_url?: string; media_details?: { sizes?: Record<string, { source_url: string }> } }[] };
};

/** Ảnh đại diện: ưu tiên cỡ vừa (nhẹ cho Facebook/Pinterest), không có thì ảnh gốc. */
function imageOf(p: Pick<WpPost, "_embedded">): string | null {
  const m = p._embedded?.["wp:featuredmedia"]?.[0];
  return m?.media_details?.sizes?.large?.source_url || m?.source_url || null;
}

function wpToSource(p: WpPost, origin: Source["origin"], category: string | null): Source {
  return {
    id: p.id,
    url: p.link,
    title: decodeEntities(p.title.rendered).trim(),
    published_at: new Date(p.date_gmt + "Z").toISOString(),
    category,
    origin,
    image_url: imageOf(p),
    content_text: htmlToText(p.content.rendered),
  };
}

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
  if (!r.ok) throw new Error(`fetch ${url} → ${r.status}`);
  return (await r.json()) as T;
}

/** Ảnh đại diện cho bài RSS (RSS không có), lấy qua REST theo id. */
async function imagesFor(site: string, ids: number[]): Promise<Map<number, string | null>> {
  const out = new Map<number, string | null>();
  if (!ids.length) return out;
  const posts = await getJson<WpPost[]>(
    `${site}/wp-json/wp/v2/posts?include=${ids.join(",")}&per_page=${ids.length}&_fields=id,_links,_embedded&_embed=wp:featuredmedia`
  );
  for (const p of posts) out.set(p.id, imageOf(p));
  return out;
}

async function upsert(env: Env, list: Source[]) {
  const now = new Date().toISOString();
  const stmt = env.DB.prepare(
    `INSERT INTO sources (id, url, title, published_at, category, origin, image_url, content_text, fetched_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET title = excluded.title, content_text = excluded.content_text,
       image_url = COALESCE(excluded.image_url, sources.image_url), fetched_at = excluded.fetched_at,
       origin = CASE WHEN sources.origin = 'rss' THEN 'rss' ELSE excluded.origin END`
  );
  await env.DB.batch(
    list.map((s) => stmt.bind(s.id, s.url, s.title, s.published_at, s.category, s.origin, s.image_url, s.content_text, now))
  );
}

async function fetchWordPress(cfg: Extract<SourceConfig, { mode: "wordpress" }>): Promise<Source[]> {
  const rssRes = await fetch(`${cfg.site}/feed/`, { headers: { "User-Agent": UA } });
  if (!rssRes.ok) throw new Error(`RSS ${rssRes.status}`);
  const rss = parseRss(await rssRes.text(), cfg.site);
  const imgs = await imagesFor(cfg.site, rss.map((s) => s.id)).catch(() => new Map<number, string | null>());
  const rssSources: Source[] = rss.map((s) => ({ ...s, image_url: imgs.get(s.id) ?? null }));
  if (cfg.archiveCategory === null) return rssSources;

  const archive = await getJson<WpPost[]>(
    `${cfg.site}/wp-json/wp/v2/posts?categories=${cfg.archiveCategory}&per_page=15&_fields=id,link,date_gmt,title,content,_links,_embedded&_embed=wp:featuredmedia`
  );
  const archiveSources = archive
    .map((p) => wpToSource(p, "archive", null))
    .filter((s) => s.content_text.length > 200 && !rssSources.some((r) => r.id === s.id));
  return [...rssSources, ...archiveSources];
}

/** Làm mới danh sách bài nguồn nếu đã cũ hơn REFRESH_MIN phút. Lỗi mạng thì giữ dữ liệu cũ. */
export async function refreshSources(env: Env, force = false): Promise<{ refreshed: boolean; error?: string }> {
  let cfg: SourceConfig;
  try {
    cfg = readSourceConfig(env);
  } catch (e) {
    return { refreshed: false, error: (e as Error).message };
  }
  const last = await env.DB.prepare("SELECT MAX(fetched_at) AS t FROM sources").first<{ t: string | null }>();
  if (!force && last?.t && Date.now() - Date.parse(last.t) < REFRESH_MIN * 60_000) return { refreshed: false };
  try {
    await upsert(env, cfg.mode === "sample" ? SAMPLE_SOURCES : await fetchWordPress(cfg));
    return { refreshed: true };
  } catch (e) {
    console.error("refreshSources", e);
    return { refreshed: false, error: String(e) };
  }
}
