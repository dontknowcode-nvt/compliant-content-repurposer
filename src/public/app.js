// Giao diện Compliant Content Repurposer: JS thuần, định tuyến bằng #hash.
const $ = (s, el = document) => el.querySelector(s);
const app = $("#app");
let STATE = null;
let pollTimer = null;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmt = (iso) => (iso ? new Date(iso).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" }) : "—");
const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }) : "—");
const hostOf = (u) => { try { return new URL(u).host; } catch { return ""; } };
const len = (s) => [...(s || "")].length;
const actor = () => localStorage.getItem("cr_name") || "Khách dùng thử";

const STATUS = {
  drafted: ["Chờ duyệt", "info"],
  approved: ["Đã duyệt, chưa đặt lịch", "brand"],
  scheduled: ["Đã đặt lịch", "warn"],
  publishing: ["Đang đăng", "warn"],
  published: ["Đã đăng", "ok"],
  published_sim: ["Đã đăng (mô phỏng)", "warn"],
  failed: ["Đăng lỗi", "bad"],
  cancelled: ["Đã hủy", ""],
};
const chip = (status, simulated = false) => {
  const [label, cls] = STATUS[status === "published" && simulated ? "published_sim" : status] || [status, ""];
  return `<span class="chip ${cls}">${esc(label)}</span>`;
};
const ROLE = { marketing: "Marketing", legal: "Pháp chế" };

function toast(msg, bad = false) {
  const t = $("#toast");
  t.textContent = msg;
  t.className = "toast" + (bad ? " bad" : "");
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (t.hidden = true), bad ? 6000 : 3500);
}

async function api(path, opts = {}) {
  const res = await fetch("/api" + path, {
    method: opts.method || "GET",
    headers: opts.body ? { "Content-Type": "application/json" } : {},
    body: opts.body ? JSON.stringify({ actor: actor(), ...opts.body }) : undefined,
    credentials: "same-origin",
  });
  let data = {};
  try { data = await res.json(); } catch { /* rỗng */ }
  if (res.status === 401 && path !== "/login") {
    await refreshState();
    const ok = await askLogin();
    if (ok) return api(path, opts);
    throw new Error("Cần đăng nhập để thao tác.");
  }
  if (!res.ok) throw new Error(data.error || `Lỗi ${res.status}`);
  return data;
}

// ---------- Đăng nhập ----------
function askLogin() {
  return new Promise((resolve) => {
    const dlg = $("#loginDlg");
    const form = $("#loginForm");
    form.name.value = localStorage.getItem("cr_name") || "";
    form.password.value = "";
    $("#loginErr").textContent = "";
    dlg.showModal();
    const onSubmit = async (e) => {
      e.preventDefault();
      $("#loginErr").textContent = "";
      try {
        localStorage.setItem("cr_name", form.name.value.trim());
        await api("/login", { method: "POST", body: { password: form.password.value } });
        dlg.close();
        cleanup();
        await refreshState();
        toast("Đã đăng nhập. Bạn có thể soạn, duyệt và đặt lịch.");
        resolve(true);
      } catch (err) {
        $("#loginErr").textContent = err.message === "Lỗi 401" ? "Sai mật khẩu." : err.message.replace("wrong_password", "Sai mật khẩu.").replace("locked", "Tạm khóa vì sai nhiều lần.");
      }
    };
    const onClose = () => { cleanup(); resolve(false); };
    const onCancel = () => dlg.close();
    function cleanup() { form.removeEventListener("submit", onSubmit); dlg.removeEventListener("close", onClose); $("#loginCancel").removeEventListener("click", onCancel); }
    form.addEventListener("submit", onSubmit);
    $("#loginCancel").addEventListener("click", onCancel);
    dlg.addEventListener("close", onClose, { once: true });
  });
}

async function ensureLogin() {
  if (STATE?.logged_in) return true;
  return askLogin();
}

// ---------- Thanh trên ----------
async function refreshState() {
  try { STATE = await api("/state"); } catch { return; }
  $("#usage").textContent = `Lượt soạn hôm nay: ${STATE.usage_today}/${STATE.compose_limit}`;
  const lb = $("#loginBtn");
  lb.textContent = STATE.logged_in ? `${actor()} · Đăng xuất` : "Đăng nhập";
  const kb = $("#killBtn");
  kb.hidden = false;
  kb.classList.toggle("on", STATE.kill_switch);
  kb.textContent = STATE.kill_switch ? "Đang dừng khẩn · Tắt" : "Dừng khẩn";
  $("#killBanner").hidden = !STATE.kill_switch;
}

$("#loginBtn").addEventListener("click", async () => {
  if (STATE?.logged_in) {
    await fetch("/api/logout", { method: "POST" });
    await refreshState();
    toast("Đã đăng xuất.");
  } else {
    await askLogin();
  }
  route();
});

$("#killBtn").addEventListener("click", async () => {
  if (!(await ensureLogin())) return;
  const on = !STATE.kill_switch;
  if (on && !confirm("Bật dừng khẩn? Robot sẽ không đăng bài nào, kể cả bài đã đến giờ.")) return;
  try {
    await api("/kill-switch", { method: "POST", body: { on } });
    await refreshState();
    toast(on ? "Đã bật dừng khẩn." : "Đã tắt dừng khẩn. Robot đăng lại theo lịch.");
    route();
  } catch (e) { toast(e.message, true); }
});

// ---------- Hộp chờ ----------
function busy(title, steps, note = "") {
  const dlg = $("#busyDlg");
  $("#busyTitle").textContent = title;
  $("#busyNote").textContent = note;
  const ol = $("#busySteps");
  ol.innerHTML = steps.map((s) => `<li>${esc(s)}</li>`).join("");
  const set = (i) => [...ol.children].forEach((li, k) => { li.className = k < i ? "done" : k === i ? "now" : ""; });
  set(0);
  if (!dlg.open) dlg.showModal();
  return { step: set, close: () => dlg.close() };
}
$("#busyDlg").addEventListener("cancel", (e) => e.preventDefault());

// ---------- Trang ----------
const routes = [
  [/^#?\/?$/, pageHome],
  [/^#\/sources$/, pageSources],
  [/^#\/jobs$/, pageJobs],
  [/^#\/jobs\/(\d+)$/, pageJob],
  [/^#\/report$/, pageReport],
  [/^#\/settings$/, pageSettings],
  [/^#\/about$/, pageAbout],
];

async function route() {
  clearInterval(pollTimer);
  const h = location.hash || "#/";
  document.querySelectorAll("#nav a").forEach((a) => a.classList.toggle("active", h === a.getAttribute("href") || (a.getAttribute("href") !== "#/" && h.startsWith(a.getAttribute("href")))));
  for (const [re, fn] of routes) {
    const m = h.match(re);
    if (m) {
      try { await fn(...m.slice(1)); } catch (e) { app.innerHTML = `<div class="card"><p class="err">${esc(e.message)}</p></div>`; }
      return;
    }
  }
  app.innerHTML = `<p>Không tìm thấy trang. <a href="#/">Về trang đầu</a></p>`;
}
window.addEventListener("hashchange", () => { route(); window.scrollTo(0, 0); });

function pageHome() {
  const fb = STATE?.facebook;
  app.innerHTML = `
  <div class="hero">
    <div>
      <h1>Bài mới trên website → bài Facebook, Pinterest đã kiểm tuân thủ, có người duyệt</h1>
      <p>Robot đọc bài trên website nguồn, <b>Claude</b> viết 3 phiên bản theo giọng thương hiệu, hệ thống kiểm hai lớp (quy tắc cố định + Claude đối chiếu với bài gốc),
      người có thẩm quyền duyệt, rồi robot tự đăng đúng giờ và báo cáo kết quả.</p>
      <div class="card">
        <h2>Thử trọn luồng trong khoảng 3 phút</h2>
        <ol class="steps">
          <li><div><b>Chọn bài nguồn</b> trong <a href="#/sources">Bài nguồn</a> và bấm <i>Soạn bằng Claude</i> (cần mật khẩu).</div></li>
          <li><div><b>Xem 3 phiên bản</b> và kết quả kiểm: từ cấm, câu khuyến cáo bắt buộc, độ dài, và từng câu Claude đã đối chiếu với bài gốc.</div></li>
          <li><div><b>Sửa thử</b> một phiên bản: hệ thống kiểm lại ngay. Thử gõ "chữa khỏi" để thấy bị chặn.</div></li>
          <li><div><b>Duyệt</b>: bài nhắc sản phẩm hoặc công dụng cần vai <i>Pháp chế</i>; bài sự kiện chỉ cần <i>Marketing</i>. Hệ thống lưu ai duyệt phiên bản nào.</div></li>
          <li><div><b>Đặt lịch</b>: chọn <i>Đăng ngay</i>; robot chạy mỗi phút sẽ đăng bài (hoặc đăng mô phỏng nếu chưa có token).</div></li>
          <li><div><b>Xem kết quả</b>: link bài trên Facebook, trạng thái Pinterest, và <a href="#/report">Báo cáo</a>.</div></li>
        </ol>
        <p class="row" style="margin-top:14px"><a class="btn btn-primary" href="#/sources">Bắt đầu: chọn bài nguồn</a>
        ${fb?.page_url ? `<a class="btn" href="${esc(fb.page_url)}" target="_blank" rel="noopener">Mở fanpage</a>` : ""}</p>
      </div>
    </div>
    <div class="grid">
      <div class="card">
        <h3>Kênh đăng</h3>
        <div class="kv">
          <span>Facebook</span><span>${fb?.ready ? '<span class="chip ok">Đăng thật qua Graph API</span>' : '<span class="chip warn">Mô phỏng: chưa có token, không gửi gì lên Facebook</span>'}</span>
          <span>Pinterest</span><span>${STATE?.pinterest?.ready ? '<span class="chip ok">Ghim thật qua API v5</span>' : '<span class="chip warn">Mô phỏng: chưa có token, không gửi gì lên Pinterest</span>'}</span>
          <span>Mô hình viết</span><span>${esc(STATE?.model || "")}</span>
        </div>
      </div>
      <div class="card callout warn">
        <b>Vì sao có người duyệt?</b> Thực phẩm bảo vệ sức khỏe phải quảng cáo đúng nội dung đã được xác nhận (NĐ 15/2018, Điều 27). Claude chỉ được viết lại từ câu chữ có trong bài gốc;
        bài nhắc sản phẩm phải có câu "Thực phẩm này không phải là thuốc…". Máy kiểm trước, người quyết định.
      </div>
      <div class="card small muted">Giới hạn chung: ${STATE?.compose_limit ?? 30} lần soạn mỗi ngày cho cả hệ thống. Dòng ghi chú cuối bài Facebook đặt bằng biến DEMO_FOOTER (tùy chọn).</div>
    </div>
  </div>`;
}

async function pageSources() {
  app.innerHTML = `<h1>Bài nguồn</h1><p class="muted">Đang tải bài nguồn…</p>`;
  const { sources, refresh_error } = await api("/sources");
  const group = (origin) => sources.filter((s) => s.origin === origin);
  const card = (s) => `
    <div class="card src">
      ${s.image_url ? `<img src="${esc(s.image_url)}" alt="" loading="lazy">` : `<div class="noimg"></div>`}
      <div>
        <h3><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></h3>
        <div class="meta">${fmtDate(s.published_at)} · ${esc(s.category || "")} · ${Number(s.chars).toLocaleString("vi-VN")} ký tự</div>
        <p>${esc(s.excerpt)}</p>
        <div class="row">
          <button class="btn btn-primary btn-sm" data-compose="${s.id}">${s.job_id ? "Soạn lại" : "Soạn bằng Claude"}</button>
          ${s.job_id ? `<a class="btn btn-sm" href="#/jobs/${s.job_id}">Xem bài #${s.job_id}</a> ${chip(s.job_status, s.job_simulated === 1)}` : ""}
        </div>
      </div>
    </div>`;
  app.innerHTML = `
    <h1>Bài nguồn</h1>
    <p class="muted">Chỉ đọc, làm mới mỗi giờ; nguồn đặt bằng SOURCE_MODE (bài mẫu hoặc website WordPress).</p>
    ${refresh_error ? `<p class="callout warn small">Không làm mới được nguồn lúc này, đang dùng dữ liệu đã lưu.</p>` : ""}
    <h2>Bài mới trên website (RSS)</h2>
    <div class="grid g2">${group("rss").map(card).join("") || '<p class="muted">Chưa có bài.</p>'}</div>
    <h2 style="margin-top:24px">Kho bài cũ: Kiến thức sức khỏe</h2>
    <p class="muted small">Hơn 1.300 bài kiến thức sức khỏe đã có trên web là nguồn nội dung sẵn để tái sử dụng.</p>
    <div class="grid g2">${group("archive").map(card).join("") || '<p class="muted">Chưa có bài.</p>'}</div>`;
  app.querySelectorAll("[data-compose]").forEach((b) => b.addEventListener("click", () => compose(Number(b.dataset.compose))));
}

async function compose(sourceId) {
  if (!(await ensureLogin())) return;
  const b = busy("Claude đang làm việc", ["Viết 3 phiên bản Facebook + Pinterest (30–90 giây)", "Kiểm quy tắc cố định", "Đối chiếu từng câu với bài gốc (20–40 giây)"], `Đừng đóng trang. ${STATE?.model || "Claude"} viết kỹ nên cần chút thời gian.`);
  try {
    const { id } = await api("/jobs", { method: "POST", body: { source_id: sourceId } });
    b.step(2);
    await api(`/jobs/${id}/check`, { method: "POST", body: {} }).catch((e) => toast("Chưa đối chiếu được: " + e.message, true));
    b.step(3);
    b.close();
    await refreshState();
    location.hash = `#/jobs/${id}`;
  } catch (e) {
    b.close();
    toast(e.message, true);
  }
}

async function pageJobs() {
  const { jobs } = await api("/jobs");
  app.innerHTML = `
    <h1>Bài đang xử lý</h1>
    <div class="table-wrap"><table>
      <thead><tr><th>#</th><th>Bài nguồn</th><th>Trạng thái</th><th>Cần duyệt bởi</th><th>Lịch / đã đăng</th><th>Facebook</th><th>Pinterest</th></tr></thead>
      <tbody>${jobs.map((j) => `
        <tr>
          <td><a href="#/jobs/${j.id}">#${j.id}</a></td>
          <td><a href="#/jobs/${j.id}">${esc(j.title)}</a><div class="small muted">Soạn lúc ${fmt(j.created_at)}</div></td>
          <td>${chip(j.status, j.simulated === 1)}${j.last_error ? `<div class="small err">${esc(j.last_error)}</div>` : ""}</td>
          <td>${j.needs_legal ? '<span class="chip warn">Pháp chế</span>' : '<span class="chip">Marketing</span>'}</td>
          <td class="small">${j.published_at ? "Đăng " + fmt(j.published_at) : j.scheduled_at ? "Lịch " + fmt(j.scheduled_at) : "—"}</td>
          <td>${j.fb_permalink ? `<a href="${esc(j.fb_permalink)}" target="_blank" rel="noopener">Xem bài</a>` : "—"}</td>
          <td class="small">${pinLabel(j.pin_status)}</td>
        </tr>`).join("") || '<tr><td colspan="7" class="muted">Chưa có bài nào. Vào <a href="#/sources">Bài nguồn</a> để bắt đầu.</td></tr>'}
      </tbody></table></div>`;
  if (jobs.some((j) => ["scheduled", "publishing"].includes(j.status))) pollTimer = setInterval(() => location.hash === "#/jobs" && pageJobs(), 10000);
}

function pinLabel(s) {
  return { prepared: '<span class="chip warn">Soạn sẵn</span>', simulated: '<span class="chip warn">Mô phỏng</span>', published: '<span class="chip ok">Đã ghim</span>', failed: '<span class="chip bad">Lỗi</span>', off: "Tắt" }[s] || "—";
}

// ---------- Trang làm việc một bài ----------
let editing = null; // id phiên bản đang sửa
let selected = null; // id phiên bản được chọn để duyệt

async function pageJob(id) {
  const d = await api(`/jobs/${id}`);
  const { job, source, variants } = d;
  if (selected && !variants.some((v) => v.id === selected)) selected = null;
  if (job.approved_variant_id) selected = job.approved_variant_id;
  if (!selected) selected = (variants.find((v) => v.ai_check?.verdict === "pass" && !v.issues.some((i) => i.level === "block")) || variants[0])?.id;
  const sel = variants.find((v) => v.id === selected);
  const pendingCheck = variants.some((v) => !v.ai_check);

  const stepIdx = { drafted: 2, approved: 4, scheduled: 5, publishing: 5, published: 6, failed: 5, cancelled: 0 }[job.status];
  const steps = ["Soạn", "Kiểm tuân thủ", "Chọn & sửa", "Duyệt", "Đặt lịch", "Đăng", "Kết quả"];

  app.innerHTML = `
    <p class="small"><a href="#/jobs">← Bài đang xử lý</a></p>
    <div class="row"><h1 class="grow">Bài #${job.id}: ${esc(source.title)}</h1>${chip(job.status, job.simulated === 1)}</div>
    <div class="stepper">${steps.map((s, i) => `<div class="${i < stepIdx ? "done" : i === stepIdx ? "now" : ""}">${i < stepIdx ? "✓ " : ""}${s}</div>`).join("")}</div>
    ${job.needs_legal ? `<p class="callout warn small"><b>Cần Pháp chế duyệt</b>: ${esc(job.legal_reason || "nội dung về sản phẩm hoặc sức khỏe")}.</p>` : `<p class="callout small">Bài sự kiện, tin tức: <b>Marketing</b> duyệt là đủ.</p>`}
    ${pendingCheck ? `<p class="callout warn small row">Có phiên bản chưa được Claude đối chiếu với bài gốc. <button class="btn btn-sm" id="runCheck">Đối chiếu ngay</button></p>` : ""}

    <h2>3 phiên bản do Claude soạn</h2>
    <div class="grid g3">${variants.map((v) => variantCard(v, job, source)).join("")}</div>

    <div class="grid g3 panel" style="grid-template-columns: 1.2fr 1fr">
      <div class="card">${actionPanel(job, sel, d)}</div>
      <div class="card">
        <h2>Bài gốc trên website</h2>
        <p class="small"><a href="${esc(source.url)}" target="_blank" rel="noopener">${esc(source.url)}</a> · đăng ${fmtDate(source.published_at)}</p>
        <div class="source-text">${esc(source.content_text)}</div>
      </div>
    </div>

    <div class="card panel">
      <h2>Nhật ký</h2>
      <ul class="timeline">${d.audit.map((a) => `<li><span class="muted">${fmt(a.created_at)}</span><span><b>${esc(a.actor)}</b> · ${esc(a.action)}${a.detail ? ` — ${esc(a.detail)}` : ""}</span></li>`).join("")}</ul>
    </div>`;

  bindJob(job, variants);
  if (["scheduled", "publishing"].includes(job.status)) {
    pollTimer = setInterval(async () => {
      if (location.hash !== `#/jobs/${id}`) return clearInterval(pollTimer);
      const j = await api(`/jobs/${id}`).catch(() => null);
      if (j && j.job.status !== job.status) { pageJob(id); refreshState(); }
    }, 5000);
  }
}

function checksBlock(v) {
  const blocks = v.issues.filter((i) => i.level === "block");
  const warns = v.issues.filter((i) => i.level === "warn");
  const rule = blocks.length
    ? `<div class="checks bad"><b>✗ Quy tắc cố định: ${blocks.length} lỗi chặn duyệt</b><ul>${blocks.map((i) => `<li>${esc(i.message)}</li>`).join("")}</ul></div>`
    : `<div class="checks ok"><b>✓ Quy tắc cố định</b>: không có từ cấm, đủ câu bắt buộc (nếu cần), đúng độ dài.</div>`;
  const warn = warns.length ? `<div class="checks warn"><ul>${warns.map((i) => `<li>${esc(i.message)}</li>`).join("")}</ul></div>` : "";
  let ai;
  if (!v.ai_check) {
    ai = `<div class="checks pending"><b>… Claude chưa đối chiếu</b>${v.ai_stale ? " phiên bản sau khi sửa" : ""}.</div>`;
  } else {
    const bad = v.ai_check.claims.filter((c) => !c.supported);
    ai = `<div class="checks ${v.ai_check.verdict === "pass" ? "ok" : "bad"}">
      <b>${v.ai_check.verdict === "pass" ? "✓" : "✗"} Claude đối chiếu với bài gốc</b>: ${esc(v.ai_check.summary)}
      <details><summary class="small">${v.ai_check.claims.length} khẳng định đã đối chiếu${bad.length ? `, ${bad.length} không có căn cứ` : ""}</summary>
        <div class="claims">${v.ai_check.claims.map((c) => `<div class="claim">${c.supported ? "✓" : "✗"} ${esc(c.claim)}${c.evidence ? `<br><q>${esc(c.evidence)}</q>` : ""}</div>`).join("")}</div>
      </details></div>`;
  }
  return rule + warn + ai;
}

function variantCard(v, job, source) {
  const isEdit = editing === v.id;
  const locked = ["publishing", "published", "cancelled"].includes(job.status);
  const head = `<header><span class="chip brand">Phiên bản ${v.idx}</span><b>${esc(v.tone)}</b>
    ${v.edited ? `<span class="chip">Đã sửa ${v.version - 1} lần</span>` : ""}
    ${v.approved ? `<span class="chip ok">✓ ${ROLE[v.approved.role]} duyệt: ${esc(v.approved.approver)}</span>` : ""}</header>`;
  if (isEdit) {
    return `<div class="card variant selected" data-v="${v.id}">${head}
      <label>Bài Facebook <span class="counter" data-count="fb_text"></span><textarea name="fb_text" rows="12">${esc(v.fb_text)}</textarea></label>
      <label>Tiêu đề Pinterest <span class="counter" data-count="pin_title"></span><input name="pin_title" value="${esc(v.pin_title)}"></label>
      <label>Mô tả Pinterest <span class="counter" data-count="pin_desc"></span><textarea name="pin_desc" rows="4">${esc(v.pin_desc)}</textarea></label>
      <label>Mô tả ảnh <span class="counter" data-count="image_alt"></span><textarea name="image_alt" rows="3">${esc(v.image_alt)}</textarea></label>
      ${v.approved ? `<p class="callout warn small">Phiên bản này đã được duyệt. Lưu thay đổi sẽ <b>hủy lần duyệt và lịch đăng</b>, cần duyệt lại.</p>` : ""}
      <div class="row end"><button class="btn btn-ghost" data-cancel-edit>Hủy</button><button class="btn btn-primary" data-save="${v.id}">Lưu và kiểm lại</button></div>
    </div>`;
  }
  return `<div class="card variant ${selected === v.id ? "selected" : ""}" data-v="${v.id}">${head}
    <div class="fbpost">
      <div class="fbhead"><div class="fbavatar">${esc((STATE?.brand || "B").slice(0, 2).toUpperCase())}</div><div class="fbname">${esc(STATE?.brand || "")}<small>Facebook · bản xem trước</small></div></div>
      <div class="fbtext">${esc(v.fb_text)}</div>
      <div class="fblink">${source.image_url ? `<img src="${esc(source.image_url)}" alt="">` : ""}<div>${esc(hostOf(source.url))} · ${esc(source.title)}</div></div>
      <div class="small muted" style="margin-top:6px">${len(v.fb_text)} ký tự</div>
    </div>
    <div class="pin"><span class="chip">Pinterest</span><b>${esc(v.pin_title)}</b>${esc(v.pin_desc)}<div class="small muted" style="margin-top:4px">Mô tả ảnh: ${esc(v.image_alt)}</div></div>
    ${checksBlock(v)}
    <div class="row">
      ${!locked ? `<button class="btn btn-sm ${selected === v.id ? "btn-primary" : ""}" data-select="${v.id}">${selected === v.id ? "✓ Đang chọn" : "Chọn bản này"}</button><button class="btn btn-sm" data-edit="${v.id}">Sửa</button>` : ""}
      <span class="grow"></span>
      <button class="btn btn-sm btn-good" data-fb="good" data-vid="${v.id}" title="Bản nháp đạt">👍 Đạt</button>
      <button class="btn btn-sm btn-bad" data-fb="bad" data-vid="${v.id}" title="Bản nháp chưa đạt">👎 Chưa đạt</button>
    </div>
    ${v.feedback ? `<div class="small muted">Góp ý: <b>${v.feedback === "good" ? "Đạt" : "Chưa đạt"}</b>${v.feedback_reason ? ` — ${esc(v.feedback_reason)}` : ""}</div>` : ""}
  </div>`;
}

function actionPanel(job, sel, d) {
  if (job.status === "cancelled") return `<h2>Bài đã hủy</h2><p class="muted">Có thể soạn lại từ trang Bài nguồn.</p>`;
  if (job.status === "published") {
    return `<h2>✓ Đã đăng</h2>
      <div class="kv">
        <span>Lúc</span><span>${fmt(job.published_at)}</span>
        <span>Facebook</span><span>${job.fb_permalink ? `<a class="btn btn-primary btn-sm" href="${esc(job.fb_permalink)}" target="_blank" rel="noopener">Mở bài trên Facebook</a>` : job.simulated ? '<span class="chip warn">Mô phỏng</span> <span class="small muted">Chưa có token Facebook nên không gửi gì lên Facebook; số liệu tương tác để trống.</span>' : job.fb_post_id ? esc(job.fb_post_id) : "Kênh tắt"}</span>
        <span>Pinterest</span><span>${pinLabel(job.pin_status)} ${job.pin_status === "prepared" ? '<span class="small muted">Nội dung ghim đã soạn và duyệt; bài nguồn không có ảnh nên chưa ghim.</span>' : ""}${job.pin_status === "simulated" ? '<span class="small muted">Chưa có token Pinterest nên không gửi gì lên Pinterest.</span>' : ""}${job.pin_status === "published" ? `<span class="small muted"> Mã ghim ${esc(job.pin_id)}.</span>` : ""}</span>
        <span>Thời gian</span><span>Từ lúc soạn đến khi đăng: ${Math.round((Date.parse(job.published_at) - Date.parse(job.created_at)) / 60000)} phút</span>
      </div>
      <p class="small muted">Chỉ số tương tác xem ở <a href="#/report">Báo cáo</a>. Với ứng dụng Meta ở chế độ phát triển, bài đăng chỉ hiện với quản trị viên của trang.</p>`;
  }
  if (job.status === "scheduled" || job.status === "publishing") {
    return `<h2>Đã đặt lịch</h2>
      <p>Robot sẽ đăng phiên bản đã duyệt lúc <b>${fmt(job.scheduled_at)}</b>. Robot chạy mỗi phút; trang tự cập nhật.</p>
      ${STATE?.kill_switch ? `<p class="callout warn">Đang bật dừng khẩn: bài sẽ chờ đến khi tắt.</p>` : `<p class="muted small">Đang chờ robot… <span class="spinner" style="display:inline-block;width:14px;height:14px;border-width:2px;vertical-align:middle;margin:0"></span></p>`}
      <div class="row"><button class="btn btn-sm" data-act="revoke">Rút lại duyệt</button><button class="btn btn-sm btn-bad" data-act="cancel">Hủy bài</button></div>`;
  }
  if ((job.status === "approved" || job.status === "failed") && job.approved_variant_id) {
    const v = d.variants.find((x) => x.id === job.approved_variant_id);
    return `<h2>Đặt lịch đăng</h2>
      ${job.status === "failed" ? `<p class="callout warn small">Lần đăng trước lỗi: ${esc(job.last_error)}</p>` : ""}
      <p>Phiên bản ${v.idx} đã được <b>${ROLE[v.approved?.role] || ""}</b> duyệt bởi <b>${esc(v.approved?.approver || "")}</b>. Robot chỉ đăng đúng nội dung này; sửa là phải duyệt lại.</p>
      <div class="row">
        <button class="btn btn-primary" data-sched="now">Đăng ngay</button>
        <button class="btn" data-sched="next">Khung giờ kế tiếp</button>
      </div>
      <div class="row" style="margin-top:10px"><input type="datetime-local" id="schedAt" style="max-width:240px"><button class="btn" data-sched="custom">Đặt giờ này</button></div>
      <div class="row" style="margin-top:10px"><button class="btn btn-sm" data-act="revoke">Rút lại duyệt</button><button class="btn btn-sm btn-bad" data-act="cancel">Hủy bài</button></div>`;
  }
  // drafted
  const need = job.needs_legal ? "legal" : "marketing";
  const blockers = [];
  if (!sel) blockers.push("Chọn một phiên bản.");
  else {
    if (sel.issues.some((i) => i.level === "block")) blockers.push("Phiên bản còn lỗi quy tắc cố định.");
    if (!sel.ai_check) blockers.push("Claude chưa đối chiếu phiên bản này với bài gốc.");
    else if (sel.ai_check.verdict !== "pass") blockers.push("Claude phát hiện câu không có căn cứ trong bài gốc.");
  }
  return `<h2>Duyệt phiên bản ${sel ? sel.idx : ""}</h2>
    ${blockers.length ? `<div class="checks bad"><b>Chưa duyệt được:</b><ul>${blockers.map((b) => `<li>${esc(b)}</li>`).join("")}</ul></div>` : `<div class="checks ok">✓ Phiên bản ${sel.idx} qua cả hai lớp kiểm, sẵn sàng duyệt.</div>`}
    <div class="grid" style="grid-template-columns:1fr 1fr;margin-top:10px">
      <label>Vai trò<select id="role"><option value="marketing" ${need === "marketing" ? "selected" : ""}>Marketing</option><option value="legal" ${need === "legal" ? "selected" : ""}>Pháp chế</option></select></label>
      <label>Tên người duyệt<input id="approver" value="${esc(actor() === "Khách dùng thử" ? "" : actor())}" placeholder="Ví dụ: Hà – Pháp chế"></label>
    </div>
    <p class="small muted">Hệ thống dùng một mật khẩu chung nên người duyệt tự chọn vai trò và ghi tên. Nếu cần gắn vai trò với tài khoản riêng, hãy thêm đăng nhập theo người dùng.</p>
    <div class="row"><button class="btn btn-primary" id="approveBtn" ${blockers.length ? "disabled" : ""}>Duyệt phiên bản này</button><button class="btn btn-sm btn-bad" data-act="cancel">Hủy bài</button></div>`;
}

function bindJob(job, variants) {
  const id = job.id;
  const rerender = () => pageJob(id);
  app.querySelectorAll("[data-select]").forEach((b) => b.addEventListener("click", () => { selected = Number(b.dataset.select); rerender(); }));
  app.querySelectorAll("[data-edit]").forEach((b) => b.addEventListener("click", async () => { if (!(await ensureLogin())) return; editing = Number(b.dataset.edit); selected = editing; rerender(); }));
  app.querySelectorAll("[data-cancel-edit]").forEach((b) => b.addEventListener("click", () => { editing = null; rerender(); }));

  const card = app.querySelector(".variant.selected [name=fb_text]")?.closest(".variant");
  if (card && editing) {
    const max = { fb_text: 1200, pin_title: 100, pin_desc: 500, image_alt: 500 };
    const upd = () => card.querySelectorAll("[data-count]").forEach((s) => {
      const n = len(card.querySelector(`[name=${s.dataset.count}]`).value);
      s.textContent = `${n}/${max[s.dataset.count]}`;
      s.style.color = n > max[s.dataset.count] ? "var(--bad)" : "";
    });
    card.addEventListener("input", upd);
    upd();
  }

  app.querySelectorAll("[data-save]").forEach((b) => b.addEventListener("click", async () => {
    const c = b.closest(".variant");
    const vid = Number(b.dataset.save);
    const body = Object.fromEntries(["fb_text", "pin_title", "pin_desc", "image_alt"].map((k) => [k, c.querySelector(`[name=${k}]`).value]));
    const bz = busy("Đang lưu và kiểm lại", ["Lưu phiên bản mới, kiểm quy tắc cố định", "Claude đối chiếu lại với bài gốc"]);
    try {
      const r = await api(`/jobs/${id}/variants/${vid}`, { method: "PUT", body });
      editing = null;
      if (!r.unchanged) {
        bz.step(1);
        await api(`/jobs/${id}/check`, { method: "POST", body: { variant_ids: [vid] } }).catch((e) => toast("Chưa đối chiếu được: " + e.message, true));
      }
      bz.close();
      rerender();
    } catch (e) { bz.close(); toast(e.message, true); }
  }));

  app.querySelectorAll("[data-fb]").forEach((b) => b.addEventListener("click", async () => {
    if (!(await ensureLogin())) return;
    let reason = "";
    if (b.dataset.fb === "bad") {
      reason = prompt("Chưa đạt vì sao? (ví dụ: giọng cứng, sai trọng tâm, quá dài) — góp ý này dùng để chỉnh câu lệnh hằng tuần.") || "";
      if (!reason.trim()) return;
    } else {
      reason = prompt("Điểm nào làm bản này đạt? (không bắt buộc)") || "";
    }
    try { await api(`/jobs/${id}/variants/${b.dataset.vid}/feedback`, { method: "POST", body: { feedback: b.dataset.fb, reason } }); toast("Đã ghi góp ý."); rerender(); }
    catch (e) { toast(e.message, true); }
  }));

  $("#runCheck")?.addEventListener("click", async () => {
    if (!(await ensureLogin())) return;
    const bz = busy("Claude đang đối chiếu", ["Đối chiếu từng câu với bài gốc"]);
    try { await api(`/jobs/${id}/check`, { method: "POST", body: {} }); } catch (e) { toast(e.message, true); }
    bz.close();
    rerender();
  });

  $("#approveBtn")?.addEventListener("click", async () => {
    if (!(await ensureLogin())) return;
    const approver = $("#approver").value.trim();
    if (!approver) return toast("Ghi tên người duyệt.", true);
    try {
      await api(`/jobs/${id}/approve`, { method: "POST", body: { variant_id: selected, role: $("#role").value, approver } });
      toast("Đã duyệt. Giờ đặt lịch đăng.");
      rerender();
    } catch (e) { toast(e.message, true); }
  });

  app.querySelectorAll("[data-sched]").forEach((b) => b.addEventListener("click", async () => {
    if (!(await ensureLogin())) return;
    let when = b.dataset.sched;
    if (when === "custom") {
      const v = $("#schedAt").value;
      if (!v) return toast("Chọn ngày giờ.", true);
      when = new Date(v).toISOString();
    }
    try {
      const r = await api(`/jobs/${id}/schedule`, { method: "POST", body: { when } });
      toast(`Đã đặt lịch ${fmt(r.scheduled_at)}.`);
      rerender();
    } catch (e) { toast(e.message, true); }
  }));

  app.querySelectorAll("[data-act]").forEach((b) => b.addEventListener("click", async () => {
    if (!(await ensureLogin())) return;
    const act = b.dataset.act;
    if (act === "cancel" && !confirm("Hủy bài này?")) return;
    try { await api(`/jobs/${id}/${act}`, { method: "POST", body: {} }); rerender(); }
    catch (e) { toast(e.message, true); }
  }));
}

// ---------- Báo cáo ----------
async function pageReport() {
  app.innerHTML = `<h1>Báo cáo</h1><p class="muted">Đang tải số liệu (gồm số liệu Facebook)…</p>`;
  const r = await api("/report");
  const q = r.quality;
  const pct = (a, b) => (b ? Math.round((a / b) * 100) + "%" : "—");
  const num = (x, unit = "") => (x == null ? "—" : `${Math.round(x * 10) / 10}${unit}`);
  const total = Object.values(r.by_status).reduce((a, b) => a + b, 0);
  app.innerHTML = `
    <h1>Báo cáo</h1>
    <p class="muted">Chỉ số của luồng làm việc (đo được ngay) và số liệu Facebook của bài đã đăng. Thước đo chính là tỷ lệ tương tác và lượt về website (đã gắn mã UTM), không phải số bài.</p>
    <div class="grid g4">
      <div class="card kpi"><span>Bài đã xử lý</span><b>${total}</b><span>${Object.entries(r.by_status).map(([k, n]) => `${(STATUS[k] || [k])[0]}: ${n}`).join(" · ") || "Chưa có"}</span></div>
      <div class="card kpi"><span>Từ lúc soạn đến khi đăng (trung vị)</span><b>${num(r.flow.median_create_to_publish_min, " phút")}</b><span>Claude soạn trung vị ${num(r.flow.median_compose_sec, " giây")}</span></div>
      <div class="card kpi"><span>Qua kiểm tuân thủ ngay lần đầu</span><b>${pct(q.first_pass, q.checked)}</b><span>${q.first_pass}/${q.checked} bản nháp qua cả quy tắc cố định và đối chiếu bài gốc</span></div>
      <div class="card kpi"><span>Bản nháp được chấm "đạt"</span><b>${pct(q.good, q.rated)}</b><span>${q.good}/${q.rated} lượt góp ý · ${q.edited} bản phải sửa tay</span></div>
      <div class="card kpi"><span>Chi phí Claude</span><b>${r.cost.per_job_vnd == null ? "—" : r.cost.per_job_vnd.toLocaleString("vi-VN") + " đ"}</b><span>mỗi bài (3 phiên bản + đối chiếu) · tổng ${r.cost.total_vnd.toLocaleString("vi-VN")} đ</span></div>
      <div class="card kpi"><span>Lượt duyệt</span><b>${(r.approvals.marketing || 0) + (r.approvals.legal || 0)}</b><span>Marketing ${r.approvals.marketing || 0} · Pháp chế ${r.approvals.legal || 0}</span></div>
      <div class="card kpi"><span>Từ web lên Facebook (bài mới)</span><b>${num(r.flow.median_web_to_facebook_hours, " giờ")}</b><span>Chỉ tính bài lên web trong vòng 7 ngày; bài cũ không tính</span></div>
      <div class="card kpi"><span>Lượt soạn hôm nay</span><b>${r.usage_today.used}/${r.usage_today.limit}</b><span>Giới hạn chung của hệ thống</span></div>
    </div>
    <h2 style="margin-top:22px">Bài đã đăng</h2>
    <div class="table-wrap"><table>
      <thead><tr><th>Bài</th><th>Đăng lúc</th><th>Cảm xúc</th><th>Bình luận</th><th>Chia sẻ</th><th>Lượt xem</th><th>Pinterest</th></tr></thead>
      <tbody>${r.posts.map((p) => `
        <tr><td><a href="#/jobs/${p.id}">${esc(p.title)}</a>${p.fb_permalink ? ` · <a href="${esc(p.fb_permalink)}" target="_blank" rel="noopener">Facebook</a>` : ""}${p.simulated ? ' <span class="chip warn">Mô phỏng</span>' : ""}${p.stats?.error ? `<div class="small muted">Chưa lấy được số liệu Facebook</div>` : ""}</td>
        <td class="small">${fmt(p.published_at)}</td>
        <td>${p.stats?.reactions ?? "—"}</td><td>${p.stats?.comments ?? "—"}</td><td>${p.stats?.shares ?? "—"}</td><td>${p.stats?.views ?? "—"}</td>
        <td>${pinLabel(p.pin_status)}</td></tr>`).join("") || '<tr><td colspan="7" class="muted">Chưa có bài đăng.</td></tr>'}
      </tbody></table></div>
    <p class="small muted">Bài đăng mô phỏng không có số liệu tương tác (hiện "—"). Với bài đăng thật, robot đọc số liệu từ Facebook để làm báo cáo.</p>`;
}

// ---------- Cài đặt ----------
async function pageSettings() {
  const { settings: s } = await api("/settings");
  const ro = STATE?.logged_in ? "" : "disabled";
  app.innerHTML = `
    <h1>Cài đặt nội dung</h1>
    <p class="muted">Nhân viên marketing tự chỉnh, không cần lập trình. Thay đổi áp dụng cho lần soạn tiếp theo. ${STATE?.logged_in ? "" : "<b>Đăng nhập để sửa.</b>"}</p>
    <form id="setForm" class="grid" style="grid-template-columns:1fr 1fr">
      <div class="card">
        <label>Giọng thương hiệu<textarea name="brand_voice" rows="6" ${ro}>${esc(s.brand_voice)}</textarea></label>
        <label>Bài mẫu đã duyệt (Claude học giọng văn)<textarea name="examples" rows="8" ${ro}>${esc(s.examples)}</textarea></label>
      </div>
      <div class="card">
        <label>Từ cấm (mỗi dòng một từ/cụm)<textarea name="banned_words" rows="8" ${ro}>${esc(s.banned_words.join("\n"))}</textarea></label>
        <label>Câu khuyến cáo bắt buộc khi nhắc sản phẩm<input name="mandatory_sentence" value="${esc(s.mandatory_sentence)}" ${ro}></label>
        <label>Cụm bắt buộc trước tên sản phẩm<input name="product_phrase" value="${esc(s.product_phrase)}" ${ro}></label>
        <div class="grid" style="grid-template-columns:1fr 1fr">
          <label>Khung giờ đăng (giờ VN, cách nhau dấu phẩy)<input name="post_slots" value="${esc(s.post_slots.join(", "))}" ${ro}></label>
          <label>Độ dài tối đa bài Facebook<input name="fb_max_chars" type="number" min="200" max="3000" value="${s.fb_max_chars}" ${ro}></label>
        </div>
        <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="facebook" style="width:auto" ${s.channels.facebook ? "checked" : ""} ${ro}> Đăng Facebook</label>
        <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="pinterest" style="width:auto" ${s.channels.pinterest ? "checked" : ""} ${ro}> Pinterest (đăng nếu có quyền API, không thì soạn sẵn)</label>
        <label>Tên chiến dịch UTM<input name="utm_campaign" value="${esc(s.utm_campaign)}" ${ro}></label>
      </div>
      <div class="row" style="grid-column:1/-1">
        <button class="btn btn-primary" ${ro}>Lưu cài đặt</button>
        <button type="button" class="btn" id="resetSet" ${ro}>Khôi phục mặc định</button>
        <span class="small muted">Thay đổi cấu trúc luồng (thêm kênh, đổi bước duyệt) thì gửi đề xuất cho đội vận hành.</span>
      </div>
    </form>
    <div class="card panel"><h2>Nhật ký hệ thống</h2><ul class="timeline" id="sysAudit"></ul></div>`;
  $("#setForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    const body = {
      brand_voice: f.brand_voice.value,
      examples: f.examples.value,
      banned_words: f.banned_words.value.split("\n").map((x) => x.trim()).filter(Boolean),
      mandatory_sentence: f.mandatory_sentence.value,
      product_phrase: f.product_phrase.value,
      post_slots: f.post_slots.value.split(",").map((x) => x.trim()).filter(Boolean),
      fb_max_chars: Number(f.fb_max_chars.value),
      channels: { facebook: f.facebook.checked, pinterest: f.pinterest.checked },
      utm_campaign: f.utm_campaign.value,
    };
    try { await api("/settings", { method: "PUT", body }); toast("Đã lưu cài đặt."); pageSettings(); refreshState(); }
    catch (err) { toast(err.message, true); }
  });
  $("#resetSet").addEventListener("click", async () => {
    if (!confirm("Khôi phục toàn bộ cài đặt mặc định?")) return;
    try { await api("/settings/reset", { method: "POST", body: {} }); toast("Đã khôi phục."); pageSettings(); } catch (err) { toast(err.message, true); }
  });
  const { audit } = await api("/audit");
  $("#sysAudit").innerHTML = audit.slice(0, 30).map((a) => `<li><span class="muted">${fmt(a.created_at)}</span><span><b>${esc(a.actor)}</b> · ${esc(a.action)}${a.job_id ? ` · <a href="#/jobs/${a.job_id}">bài #${a.job_id}</a>` : ""}${a.detail ? ` — ${esc(a.detail)}` : ""}</span></li>`).join("");
}

function pageAbout() {
  app.innerHTML = `
    <h1>Cách hoạt động</h1>
    <div class="grid g2">
      <div class="card"><h3>1. Đọc bài nguồn</h3><p>Chế độ sample: 8 bài mẫu có sẵn. Chế độ wordpress: RSS của website cho bài mới, API WordPress công khai cho kho bài cũ. Chỉ đọc, làm mới mỗi giờ.</p></div>
      <div class="card"><h3>2. Claude soạn</h3><p>Claude (mặc định Opus 5.5, đổi bằng biến MODEL) viết 3 phiên bản (kể chuyện, điểm tin, hỏi–đáp), mỗi bản gồm bài Facebook, tiêu đề, mô tả và mô tả ảnh Pinterest. Câu lệnh có giọng thương hiệu, bài mẫu và quy tắc ngành từ trang Cài đặt.</p></div>
      <div class="card"><h3>3. Kiểm hai lớp</h3><p>Lớp 1 quy tắc cố định: từ cấm, câu khuyến cáo bắt buộc, cụm "Thực phẩm bảo vệ sức khỏe", độ dài, không tự chèn link. Lớp 2 Claude đối chiếu từng khẳng định với bài gốc, trích câu làm căn cứ. Lỗi ở lớp nào cũng chặn duyệt.</p></div>
      <div class="card"><h3>4. Người duyệt</h3><p>Bài nhắc sản phẩm hoặc công dụng cần Pháp chế, bài sự kiện cần Marketing. Duyệt gắn với mã băm nội dung: sửa một chữ là lần duyệt mất hiệu lực, lịch bị hủy.</p></div>
      <div class="card"><h3>5. Robot đăng</h3><p>Cron chạy mỗi phút, đăng bài đã duyệt đến giờ qua Facebook Graph API; kiểm lại mã băm ngay trước khi đăng. Nút dừng khẩn chặn mọi lịch. Pinterest: ghim qua API v5. Kênh nào chưa có token thì đăng mô phỏng: bài vẫn đi đủ trạng thái và được gắn nhãn "Mô phỏng", không gửi gì ra ngoài.</p></div>
      <div class="card"><h3>6. Báo cáo và góp ý</h3><p>Thời gian xử lý, tỷ lệ qua kiểm lần đầu, tỷ lệ bản nháp đạt, chi phí Claude mỗi bài, số liệu Facebook. Góp ý "chưa đạt" kèm lý do để chỉnh câu lệnh hằng tuần.</p></div>
    </div>
    <p class="small muted" style="margin-top:14px">Công nghệ: Cloudflare Workers, D1, cron trigger, Hono, Anthropic SDK; giao diện HTML/JS thuần. Bí mật (khóa API, token) lưu trong kho bí mật của Cloudflare, không nằm trong mã nguồn.</p>`;
}

await refreshState();
route();
