// Gọi Claude: soạn 3 phiên bản và đối chiếu bản nháp với bài gốc. Đầu ra JSON theo lược đồ cố định.
import Anthropic from "@anthropic-ai/sdk";
import type { Env } from "./index";
import type { Settings } from "./rules";
import { CHECKER_SCHEMA, CHECKER_SYSTEM, WRITER_SCHEMA, checkerUser, writerSystem, writerUser } from "./prompts";

export type Draft = { tone: string; fb_text: string; pin_title: string; pin_desc: string; image_alt: string };
export type WriterOut = {
  variants: Draft[];
  mentions_product: boolean;
  health_claim: boolean;
  topic_type: "product" | "health" | "event";
};
export type CheckerOut = {
  results: {
    id: number;
    verdict: "pass" | "fail";
    summary: string;
    claims: { claim: string; supported: boolean; evidence: string }[];
    mentions_product: boolean;
    health_claim: boolean;
  }[];
};
export type Usage = { input_tokens: number; output_tokens: number };

export class ClaudeError extends Error {}

async function callJson<T>(
  env: Env,
  opts: { system: string; user: string; schema: object; effort: "low" | "medium" | "high" }
): Promise<{ data: T; usage: Usage }> {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: 170_000, maxRetries: 1 });
  const res = await client.beta.messages.create({
    model: env.MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    thinking: { type: "adaptive" },
    output_config: { effort: opts.effort, format: { type: "json_schema", schema: opts.schema as Record<string, unknown> } },
    system: [{ type: "text", text: opts.system, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: opts.user }],
  });
  if (res.stop_reason === "refusal") throw new ClaudeError("Claude từ chối yêu cầu này.");
  if (res.stop_reason === "max_tokens") throw new ClaudeError("Claude trả lời quá dài, bị cắt.");
  const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  let data: T;
  try {
    data = JSON.parse(text) as T;
  } catch {
    throw new ClaudeError("Không đọc được kết quả JSON của Claude.");
  }
  return {
    data,
    usage: {
      input_tokens:
        res.usage.input_tokens + (res.usage.cache_read_input_tokens ?? 0) + (res.usage.cache_creation_input_tokens ?? 0),
      output_tokens: res.usage.output_tokens,
    },
  };
}

export async function writeDrafts(
  env: Env,
  settings: Settings,
  source: { title: string; url: string; content_text: string }
): Promise<{ out: WriterOut; usage: Usage }> {
  const { data, usage } = await callJson<WriterOut>(env, {
    system: writerSystem(settings, env.BRAND_NAME || "Example Brand"),
    user: writerUser(source.title, source.url, source.content_text),
    schema: WRITER_SCHEMA,
    effort: "medium",
  });
  if (!Array.isArray(data.variants) || data.variants.length === 0) throw new ClaudeError("Claude không trả về phiên bản nào.");
  return { out: { ...data, variants: data.variants.slice(0, 3) }, usage };
}

export async function checkDrafts(
  env: Env,
  source: { title: string; content_text: string },
  drafts: { id: number; fb_text: string; pin_title: string; pin_desc: string; image_alt: string }[]
): Promise<{ out: CheckerOut; usage: Usage }> {
  const { data, usage } = await callJson<CheckerOut>(env, {
    system: CHECKER_SYSTEM,
    user: checkerUser({ title: source.title, content: source.content_text }, drafts),
    schema: CHECKER_SCHEMA,
    effort: "low",
  });
  return { out: data, usage };
}

/** Chi phí ước tính (đồng) theo giá Claude Opus 5.5: 4 USD / 1 triệu token vào, 20 USD / 1 triệu token ra. */
export function costVnd(u: Usage, usdVnd: number): number {
  return Math.round(((u.input_tokens * 4 + u.output_tokens * 20) / 1_000_000) * usdVnd);
}
