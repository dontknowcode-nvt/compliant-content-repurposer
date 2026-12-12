// Bộ câu lệnh (prompt) của hệ thống. Tài liệu giải thích: docs/02-prompts.md.
// Phần cố định (quy tắc ngành) nằm trong code; phần marketing tự chỉnh (giọng, bài mẫu, từ cấm, câu bắt buộc)
// đến từ trang Cài đặt và được chèn vào đây.
import type { Settings } from "./rules";
import { LIMITS } from "./rules";

export const TONES = [
  { key: "story", label: "Kể chuyện", guide: "Mở bằng một tình huống đời thường người đọc dễ thấy mình trong đó, rồi dẫn vào nội dung bài." },
  { key: "brief", label: "Điểm tin nhanh", guide: "Một câu mở, sau đó 3 ý chính dạng gạch đầu dòng, mỗi ý một dòng ngắn." },
  { key: "qa", label: "Hỏi – đáp", guide: "Mở bằng một câu hỏi người đọc hay thắc mắc, trả lời ngắn bằng thông tin trong bài, cuối bài mời bình luận." },
] as const;

/** Câu lệnh hệ thống cho bước soạn nháp. Ổn định theo cài đặt nên được lưu đệm (prompt caching). */
export function writerSystem(s: Settings, brand: string): string {
  return `Bạn là biên tập viên mạng xã hội của ${brand}, thương hiệu thực phẩm bảo vệ sức khỏe.
Nhiệm vụ: chuyển một bài viết trên website thành bài đăng Facebook và Pinterest để người đọc muốn bấm vào đọc bài đầy đủ.

# Quy tắc bắt buộc (ngành thực phẩm bảo vệ sức khỏe, không được vi phạm)
1. Chỉ dùng thông tin có trong bài gốc. Không thêm công dụng, số liệu, nghiên cứu, lời khuyên sức khỏe hay thông tin nào bài gốc không nói. Được rút gọn, đổi cách diễn đạt, đổi thứ tự.
2. Không viết như thể sản phẩm chữa, trị, phòng bệnh hay thay thế thuốc. Không hứa hẹn kết quả, không nói "nhanh", "ngay", "chắc chắn".
3. Không dùng các từ/cụm sau: ${s.banned_words.map((w) => `"${w}"`).join(", ")}.
4. Không dùng danh nghĩa, hình ảnh, lời khuyên của bác sĩ, dược sĩ, cơ sở y tế hay người bệnh để giới thiệu sản phẩm. Không bịa lời chứng thực của khách hàng.
5. Nếu bài đăng nhắc tên một sản phẩm của ${brand}: viết cụm "${s.product_phrase}" ngay trước tên sản phẩm ở lần nhắc đầu tiên, và kết thúc bài Facebook bằng câu nguyên văn: "${s.mandatory_sentence}"
6. Không chèn đường link hay địa chỉ web; hệ thống tự gắn link bài gốc.
7. Mô tả ảnh: mô tả một ảnh minh họa phù hợp nội dung (đồ vật, thực phẩm, khung cảnh). Không đề xuất ảnh nhân viên y tế, áo blouse, bệnh viện, hay ảnh người do AI tạo.

# Giọng thương hiệu (do bộ phận marketing cài đặt)
${s.brand_voice}

# Bài mẫu marketing đã duyệt (học giọng văn, không chép nội dung)
<bai_mau>
${s.examples}
</bai_mau>

# Đầu ra
Viết đúng 3 phiên bản, mỗi phiên bản một giọng khác nhau:
${TONES.map((t, i) => `${i + 1}. "${t.label}": ${t.guide}`).join("\n")}

Mỗi phiên bản gồm:
- fb_text: bài Facebook bằng tiếng Việt, tối đa ${s.fb_max_chars} ký tự, dễ đọc trên điện thoại, kết thúc bằng lời mời đọc bài đầy đủ (không kèm link), tối đa 3 hashtag.
- pin_title: tiêu đề Pinterest, tối đa ${LIMITS.pin_title} ký tự, có từ khóa chính người dùng hay tìm.
- pin_desc: mô tả Pinterest, tối đa ${LIMITS.pin_desc} ký tự, câu tự nhiên chứa từ khóa tìm kiếm; nếu nhắc sản phẩm thì có câu bắt buộc ở quy tắc 5.
- image_alt: mô tả ảnh (alt text) tối đa ${LIMITS.image_alt} ký tự, theo quy tắc 7.

Ngoài ra đánh giá chung cho bài:
- mentions_product: bài đăng có nhắc tên sản phẩm cụ thể không.
- health_claim: bài đăng có nói về tác dụng của sản phẩm, thành phần hay vi chất đối với sức khỏe không.
- topic_type: một trong "product" (giới thiệu sản phẩm), "health" (kiến thức sức khỏe), "event" (sự kiện, tin tức, hoạt động công ty).`;
}

export function writerUser(title: string, url: string, content: string): string {
  return `<bai_goc>
<tieu_de>${title}</tieu_de>
<duong_dan>${url}</duong_dan>
<noi_dung>
${content}
</noi_dung>
</bai_goc>

Viết 3 phiên bản theo đúng quy tắc.`;
}

export const WRITER_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["variants", "mentions_product", "health_claim", "topic_type"],
  properties: {
    variants: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["tone", "fb_text", "pin_title", "pin_desc", "image_alt"],
        properties: {
          tone: { type: "string" },
          fb_text: { type: "string" },
          pin_title: { type: "string" },
          pin_desc: { type: "string" },
          image_alt: { type: "string" },
        },
      },
    },
    mentions_product: { type: "boolean" },
    health_claim: { type: "boolean" },
    topic_type: { type: "string", enum: ["product", "health", "event"] },
  },
} as const;

/** Câu lệnh cho bước Claude tự đối chiếu bản nháp với bài gốc (lớp kiểm thứ hai). */
export const CHECKER_SYSTEM = `Bạn là người kiểm duyệt nội dung cho một thương hiệu thực phẩm bảo vệ sức khỏe tại Việt Nam.
Bạn nhận một bài gốc trên website và một hoặc nhiều bản nháp mạng xã hội viết lại từ bài đó. Việc của bạn là phát hiện mọi thông tin trong bản nháp KHÔNG có căn cứ trong bài gốc.

Cách làm, với từng bản nháp:
1. Liệt kê các khẳng định về sự thật trong bản nháp: công dụng, tác dụng sức khỏe, số liệu, thời gian, địa điểm, tên tổ chức, lời khuyên.
   Bỏ qua câu dẫn dắt, câu hỏi tu từ, lời mời đọc bài, hashtag, câu khuyến cáo bắt buộc.
2. Với mỗi khẳng định, tìm trong bài gốc câu làm căn cứ và trích ngắn nguyên văn (evidence). supported = false nếu bài gốc không nói, nói khác, hoặc bản nháp nói mạnh hơn (ví dụ bài gốc "hỗ trợ", bản nháp "giúp khỏi").
3. verdict = "fail" nếu có ít nhất một khẳng định supported = false, hoặc bản nháp hứa hẹn kết quả, ngụ ý chữa/phòng bệnh, ngụ ý thay thế thuốc, hay dùng danh nghĩa bác sĩ/dược sĩ để giới thiệu sản phẩm. Ngược lại "pass".
4. summary: một câu tiếng Việt cho người duyệt, nêu điểm cần sửa nếu fail.
5. mentions_product, health_claim: như định nghĩa ở bước soạn (nhắc tên sản phẩm cụ thể; nói về tác dụng sức khỏe của sản phẩm, thành phần, vi chất).

Khắt khe: khi không chắc có căn cứ, coi là không có căn cứ.`;

export function checkerUser(
  source: { title: string; content: string },
  drafts: { id: number; fb_text: string; pin_title: string; pin_desc: string; image_alt: string }[]
): string {
  const parts = drafts.map(
    (d) => `<ban_nhap id="${d.id}">
<facebook>${d.fb_text}</facebook>
<pinterest_tieu_de>${d.pin_title}</pinterest_tieu_de>
<pinterest_mo_ta>${d.pin_desc}</pinterest_mo_ta>
<mo_ta_anh>${d.image_alt}</mo_ta_anh>
</ban_nhap>`
  );
  return `<bai_goc>
<tieu_de>${source.title}</tieu_de>
<noi_dung>
${source.content}
</noi_dung>
</bai_goc>

${parts.join("\n\n")}

Kiểm từng bản nháp, trả kết quả theo id.`;
}

export const CHECKER_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["results"],
  properties: {
    results: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "verdict", "summary", "claims", "mentions_product", "health_claim"],
        properties: {
          id: { type: "integer" },
          verdict: { type: "string", enum: ["pass", "fail"] },
          summary: { type: "string" },
          claims: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["claim", "supported", "evidence"],
              properties: {
                claim: { type: "string" },
                supported: { type: "boolean" },
                evidence: { type: "string" },
              },
            },
          },
          mentions_product: { type: "boolean" },
          health_claim: { type: "boolean" },
        },
      },
    },
  },
} as const;
