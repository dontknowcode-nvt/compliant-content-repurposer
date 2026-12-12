// Chạy máy chủ dev của Wrangler kèm "đồng hồ" gọi cron mỗi phút.
// Wrangler dev không tự chạy cron trigger, nên không có đồng hồ này thì bài đã đặt lịch (kể cả "Đăng ngay")
// sẽ đứng yên. Trên Cloudflare thật, cron trigger trong wrangler.toml làm việc này.
import { spawn } from "node:child_process";

const args = process.argv.slice(2);
const child = spawn("npx", ["wrangler", "dev", "--test-scheduled", ...args], { stdio: ["inherit", "pipe", "inherit"] });

let url = null;
child.stdout.on("data", (buf) => {
  const text = buf.toString();
  process.stdout.write(text);
  const m = text.match(/Ready on (https?:\/\/[^\s]+)/);
  if (m) url = m[1];
});

const tick = setInterval(async () => {
  if (!url) return;
  try {
    await fetch(new URL("/cdn-cgi/handler/scheduled", url));
  } catch {
    /* máy chủ đang khởi động lại, lần sau thử tiếp */
  }
}, 60_000);

const stop = () => {
  clearInterval(tick);
  child.kill();
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
child.on("exit", (code) => {
  clearInterval(tick);
  process.exit(code ?? 0);
});
