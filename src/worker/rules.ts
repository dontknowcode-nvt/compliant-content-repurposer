// Lớp kiểm tuân thủ thứ nhất: quy tắc cố định, không dùng AI.
// Chạy trên mọi phiên bản, mọi lần sửa. Có lỗi mức "block" thì không cho duyệt.
import productNames from "./data/products.json";

export type Settings = {
  brand_voice: string;
  examples: string;
  banned_words: string[];
  mandatory_sentence: string;
  product_phrase: string;
  fb_max_chars: number;
  post_slots: string[]; // "HH:MM" giờ Việt Nam
  channels: { facebook: boolean; pinterest: boolean };
  utm_campaign: string;
};

export const DEFAULT_SETTINGS: Settings = {
  brand_voice:
    "Ấm áp, gần gũi như một người bạn hiểu biết về sức khỏe trò chuyện với bạn bè. Câu ngắn, dễ đọc trên điện thoại. " +
    "Mở bài bằng một tình huống đời thường hoặc một câu hỏi người đọc hay gặp. Không phóng đại, không hứa hẹn kết quả, " +
    "không gây sợ hãi. Xưng bằng tên thương hiệu hoặc \"chúng mình\", gọi người đọc là \"bạn\". Tối đa 3 biểu tượng cảm xúc, 3 hashtag.",
  examples:
    "Bạn có hay thấy mỏi mắt sau một ngày dài nhìn màn hình? 👀\n" +
    "Chuyên mục Kiến thức sức khỏe tuần này tổng hợp vài thói quen nhỏ giúp đôi mắt được nghỉ ngơi: quy tắc 20-20-20, " +
    "chớp mắt thường xuyên, giữ khoảng cách màn hình phù hợp.\n" +
    "Đọc đầy đủ trong bài viết dưới đây nhé 👇\n#KienThucSucKhoe #SongKhoe",
  banned_words: [
    "chữa khỏi",
    "chữa bệnh",
    "điều trị",
    "đặc trị",
    "trị dứt điểm",
    "khỏi hẳn",
    "khỏi bệnh",
    "thay thế thuốc",
    "thần dược",
    "tốt nhất",
    "số 1",
    "100%",
    "cam kết hiệu quả",
    "không tác dụng phụ",
    "bác sĩ khuyên",
    "dược sĩ khuyên",
    "chuyên gia khuyên dùng",
  ],
  mandatory_sentence: "Thực phẩm này không phải là thuốc và không có tác dụng thay thế thuốc chữa bệnh.",
  product_phrase: "Thực phẩm bảo vệ sức khỏe",
  fb_max_chars: 1200,
  post_slots: ["08:30", "12:00", "20:00"],
  channels: { facebook: true, pinterest: true },
  utm_campaign: "content_robot",
};

export const LIMITS = { pin_title: 100, pin_desc: 500, image_alt: 500 };

export type Issue = { level: "block" | "warn"; field: string; message: string };

export type VariantText = {
  fb_text: string;
  pin_title: string;
  pin_desc: string;
  image_alt: string;
};

/** Chuẩn hóa để so khớp: chữ thường, gộp khoảng trắng, NFC. */
export function norm(s: string): string {
  return s.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
}

/** Tên sản phẩm bỏ tiền tố "TPBVSK", dùng để phát hiện bài nhắc sản phẩm. */
const PRODUCT_KEYS = (productNames as string[])
  .map((n) => n.replace(/^TPBVSK\s+/i, "").trim())
  .filter((n) => n.length >= 4);

export function findProducts(text: string): string[] {
  const t = norm(text);
  return PRODUCT_KEYS.filter((p) => t.includes(norm(p)));
}

function containsWord(haystack: string, word: string): boolean {
  const w = norm(word);
  if (!w) return false;
  // Ranh giới từ cho chữ có dấu: trước và sau không được là chữ/số.
  const esc = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^\\p{L}\\p{N}])${esc}($|[^\\p{L}\\p{N}])`, "u").test(haystack);
}

/** Chuỗi chứa câu bắt buộc chưa? So sau khi chuẩn hóa, bỏ dấu chấm cuối. */
function hasSentence(text: string, sentence: string): boolean {
  const s = norm(sentence).replace(/[.。]+$/, "");
  return norm(text).includes(s);
}

/**
 * Kiểm một phiên bản. mentionsProduct: bài nhắc sản phẩm (do quy tắc phát hiện hoặc Claude đánh dấu).
 * Câu bắt buộc chỉ cần ở bài Facebook (Pinterest giới hạn 500 ký tự nhưng vẫn cảnh báo nếu thiếu).
 */
export function checkVariant(v: VariantText, settings: Settings, mentionsProduct: boolean): Issue[] {
  const issues: Issue[] = [];
  const fields: [keyof VariantText, string][] = [
    ["fb_text", "Bài Facebook"],
    ["pin_title", "Tiêu đề Pinterest"],
    ["pin_desc", "Mô tả Pinterest"],
    ["image_alt", "Mô tả ảnh"],
  ];

  // Câu khuyến cáo bắt buộc tự nó chứa "thay thế thuốc", "chữa bệnh": bỏ ra trước khi dò từ cấm.
  const sentence = norm(settings.mandatory_sentence).replace(/[.。]+$/, "");
  for (const [key, label] of fields) {
    const text = sentence ? norm(v[key]).split(sentence).join(" ") : norm(v[key]);
    if (!norm(v[key])) issues.push({ level: "block", field: key, message: `${label} đang trống.` });
    for (const w of settings.banned_words) {
      if (containsWord(text, w)) {
        issues.push({ level: "block", field: key, message: `${label} có từ cấm "${w}".` });
      }
    }
    if (/https?:\/\/|www\./i.test(v[key])) {
      issues.push({
        level: "block",
        field: key,
        message: `${label} tự chèn đường link. Hệ thống tự gắn link bài gốc kèm mã theo dõi.`,
      });
    }
  }

  const fbLen = [...v.fb_text].length;
  if (fbLen > settings.fb_max_chars) {
    issues.push({ level: "block", field: "fb_text", message: `Bài Facebook dài ${fbLen} ký tự, vượt ${settings.fb_max_chars}.` });
  }
  if ([...v.pin_title].length > LIMITS.pin_title) {
    issues.push({ level: "block", field: "pin_title", message: `Tiêu đề Pinterest vượt ${LIMITS.pin_title} ký tự.` });
  }
  if ([...v.pin_desc].length > LIMITS.pin_desc) {
    issues.push({ level: "block", field: "pin_desc", message: `Mô tả Pinterest vượt ${LIMITS.pin_desc} ký tự.` });
  }
  if ([...v.image_alt].length > LIMITS.image_alt) {
    issues.push({ level: "block", field: "image_alt", message: `Mô tả ảnh vượt ${LIMITS.image_alt} ký tự.` });
  }

  const hashtags = v.fb_text.match(/#[\p{L}\p{N}_]+/gu) ?? [];
  if (hashtags.length > 5) {
    issues.push({ level: "warn", field: "fb_text", message: `Có ${hashtags.length} hashtag; nên tối đa 5.` });
  }

  if (mentionsProduct) {
    if (!hasSentence(v.fb_text, settings.mandatory_sentence)) {
      issues.push({ level: "block", field: "fb_text", message: `Bài nhắc sản phẩm nhưng thiếu câu bắt buộc: "${settings.mandatory_sentence}"` });
    }
    if (!norm(v.fb_text).includes(norm(settings.product_phrase))) {
      issues.push({ level: "block", field: "fb_text", message: `Bài nhắc sản phẩm nhưng thiếu cụm "${settings.product_phrase}".` });
    }
    if (!hasSentence(v.pin_desc, settings.mandatory_sentence)) {
      issues.push({ level: "warn", field: "pin_desc", message: "Mô tả Pinterest nhắc sản phẩm nhưng chưa có câu khuyến cáo." });
    }
  }
  return issues;
}

export function hasBlocking(issues: Issue[]): boolean {
  return issues.some((i) => i.level === "block");
}

/** Gắn mã theo dõi (UTM) vào link bài gốc để đo lượt về website theo kênh. */
export function withUtm(url: string, source: "facebook" | "pinterest", campaign: string, jobId: number): string {
  const u = new URL(url);
  u.searchParams.set("utm_source", source);
  u.searchParams.set("utm_medium", "social");
  u.searchParams.set("utm_campaign", campaign);
  u.searchParams.set("utm_content", `job${jobId}`);
  return u.toString();
}
