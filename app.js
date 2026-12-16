"use strict";

// ============================================
// تنظیمات Supabase
// ============================================
const SUPABASE_URL = "https://eeyzxfevugwigumovclw.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_xzX_sBZpYf4QD4PgA7G6gQ_GuYE0UUF";

let sb = null, user = null, profile = null, pollTimer = null, notifs = [];
let resultCtx = null;

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const v = (form, key) => new FormData(form).get(key)?.toString().trim() || "";
const admin = () => profile?.role === "admin";

const stages = { contact: "تماس/مراجعه", visit: "بازدید", meeting: "نشست", contract: "قرارداد" };
const nextStage = { contact: "visit", visit: "meeting", meeting: "contract" };
const lossReasons = {
  contact: ["فایل مناسب نداشتیم", "مشتری منصرف شد", "بودجه نامناسب", "خارج از محدوده", "سایر"],
  visit: ["فایل پسندیده نشد", "قیمت توافق نشد", "مشتری منصرف شد", "سایر"],
  meeting: ["شرایط توافق نشد", "مالک منصرف شد", "مدارک ناقص", "سایر"],
};

// ---------- خطای فارسی ----------
const ERR_FA = [
  [/Invalid login credentials/i, "ایمیل یا رمز عبور اشتباه است."],
  [/Email not confirmed/i, "ایمیل شما تأیید نشده است."],
  [/User already registered/i, "این ایمیل قبلاً ثبت شده است."],
  [/Password should be at least/i, "رمز عبور حداقل ۶ کاراکتر باید باشد."],
  [/row-level security|permission denied/i, "دسترسی لازم برای این عملیات را ندارید."],
  [/duplicate key/i, "این مورد قبلاً ثبت شده است."],
  [/failed to fetch|network/i, "ارتباط با سرور برقرار نشد؛ اینترنت خود را بررسی کنید."],
];
function faErr(e) {
  if (!e) return "";
  for (const [rx, msg] of ERR_FA) if (rx.test(e.message || "")) return msg;
  return e.message || "خطای نامشخص";
}

// ---------- اعلان شناور ----------
function toast(text, type = "info") {
  const t = document.createElement("div");
  t.className = "toast " + type;
  t.textContent = text;
  $("#toastWrap").appendChild(t);
  setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 400); }, 3800);
}
const ok = m => toast(m, "ok");
const bad = m => toast(m, "err");

// ---------- شروع ----------
async function start() {
  if (SUPABASE_URL.startsWith("YOUR_") || SUPABASE_ANON_KEY.startsWith("YOUR_")) {
    $("#error").textContent = "ابتدا نشانی پروژه و کلید عمومی Supabase را در app.js وارد کنید.";
    return;
  }
  sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const { data, error } = await sb.auth.getSession();
  if (error) { $("#error").textContent = faErr(error); return; }
  if (data.session) await enter(data.session.user);

  sb.auth.onAuthStateChange(async (_ev, session) => {
    if (session) {
      if (!profile || profile.id !== session.user.id) await enter(session.user);
    } else {
      profile = null; user = null;
      $("#app").classList.add("hidden");
      $("#login").classList.remove("hidden");
    }
  });
}

async function enter(authUser) {
  user = authUser;
  const { data, error } = await sb.from("profiles").select("*").eq("id", authUser.id).single();

  if (error || !data) {
    $("#error").textContent = error ? faErr(error) : "پروفایل یافت نشد.";
    await sb.auth.signOut();
    return;
  }
  if (!data.is_active) {
    $("#error").textContent = "حساب شما ساخته شد اما هنوز مدیر آن را فعال نکرده است. پس از فعال‌سازی دوباره وارد شوید.";
    await sb.auth.signOut();
    return;
  }

  profile = data;
  $("#error").textContent = "";
  $("#login").classList.add("hidden");
  $("#app").classList.remove("hidden");
  $("#who").textContent = `${profile.full_name} · ${admin() ? "مدیر" : "مشاور"}`;
  $("#adminTab").classList.toggle("hidden", !admin());

  tab("dash");
  await loadNotifications();
  if (!pollTimer) pollTimer = setInterval(loadNotifications, 30000);
}

// ============================================
// ورود / ثبت‌نام / خروج
// ============================================
$("#loginForm").onsubmit = async e => {
  e.preventDefault();
  const { error } = await sb.auth.signInWithPassword({
    email: $("#email").value.trim(),
    password: $("#password").value
  });
  if (error) $("#error").textContent = faErr(error);
};

$("#signupForm").onsubmit = async e => {
  e.preventDefault();
  $("#signupError").textContent = "";
  const { error } = await sb.auth.signUp({
    email: $("#suEmail").value.trim(),
    password: $("#suPass").value,
    options: { data: { full_name: $("#suName").value.trim() } }
  });
  if (error) { $("#signupError").style.color = ""; $("#signupError").textContent = faErr(error); return; }
  $("#suName").value = $("#suEmail").value = $("#suPass").value = "";
  $("#signupError").style.color = "#1f7a4d";
  $("#signupError").textContent = "ثبت‌نام انجام شد ✅ پس از تأیید مدیر، از صفحه ورود وارد شوید.";
};

$("#showSignup").onclick = e => { e.preventDefault(); $("#loginBox").classList.add("hidden"); $("#signupBox").classList.remove("hidden"); };
$("#showLogin").onclick = e => { e.preventDefault(); $("#signupBox").classList.add("hidden"); $("#loginBox").classList.remove("hidden"); };
$("#logout").onclick = async () => { await sb?.auth.signOut(); };

// ============================================
// تب‌ها
// ============================================
function tab(name) {
  document.querySelectorAll("main section").forEach(s => s.classList.add("hidden"));
  document.querySelectorAll(".tabs button").forEach(b => b.classList.remove("active"));
  const target = $("#" + name);
  const btn = document.querySelector(`.tabs [data-tab="${name}"]`);
  if (target) target.classList.remove("hidden");
  if (btn) btn.classList.add("active");
  if (name === "dash") dashboard();
  if (name === "clients") clients();
  if (name === "files") files();
  if (name === "requests") requests();
  if (name === "reports") reports();
  if (name === "users") users();
}
document.querySelector("nav").onclick = e => {
  const b = e.target.closest("[data-tab]");
  if (b) tab(b.dataset.tab);
};

// ============================================
// داشبورد
// ============================================
async function dashboard() {
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  let q = sb.from("activity_events").select("event_type").gte("created_at", since);
  if (!admin()) q = q.eq("consultant_id", user.id);
  const { data, error } = await q;
  if (error) return bad(faErr(error));

  const counts = { contact: 0, visit: 0, meeting: 0, contract: 0 };
  (data || []).forEach(i => { if (i.event_type in counts) counts[i.event_type]++; });
  $("#stats").innerHTML = Object.entries(counts).map(([k, n]) =>
    `<article><small>${stages[k]}</small><b>${n}</b></article>`).join("");
}

// ============================================
// مشتریان
// ============================================
let allClients = [];

$("#clientForm").onsubmit = async e => {
  e.preventDefault();
  const form = e.target;
  const { data, error } = await sb.from("clients").insert({
    consultant_id: user.id,
    customer_name: v(form, "customer_name"), phone: v(form, "phone"),
    source: v(form, "source"), deal_group: v(form, "deal_group"),
    requirement: v(form, "requirement"), budget: v(form, "budget"), notes: v(form, "notes")
  }).select().single();
  if (error) return bad(faErr(error));

  const ev = await sb.from("activity_events").insert({
    client_id: data.id, consultant_id: user.id, event_type: "contact", outcome: "success", notes: "ثبت اولیه"
  });
  if (ev.error) return bad(faErr(ev.error));

  form.reset();
  await clients();
  ok("مشتری ثبت شد.");
};

async function clients() {
  let q = sb.from("clients")
    .select("*,consultant:profiles!clients_consultant_id_fkey(full_name)")
    .order("created_at", { ascending: false });
  if (!admin()) q = q.eq("consultant_id", user.id);
  const { data, error } = await q;
  if (error) return bad(faErr(error));
  allClients = data || [];
  renderClients();
}

function renderClients() {
  const qs = ($("#clientSearch")?.value || "").trim().toLowerCase();
  const deal = $("#clientDealFilter")?.value || "";
  const status = $("#clientStatusFilter")?.value || "";

  const filtered = allClients.filter(c =>
    (!qs || (c.customer_name || "").toLowerCase().includes(qs) || (c.phone || "").includes(qs)) &&
    (!deal || c.deal_group === deal) &&
    (!status || c.status === status)
  );

  $("#clientList").innerHTML = filtered.map(c => {
    const stage = stages[c.current_stage || "contact"];
    const badge = c.status === "won" ? `<span class="badge won">قرارداد بسته شد</span>`
      : c.status === "lost" ? `<span class="badge off">ریزش</span>`
      : `<span class="badge">در جریان</span>`;
    const can = c.status === "active" && nextStage[c.current_stage || "contact"];
    return `
      <article>
        <b>${esc(c.customer_name)}</b>${badge}<span class="badge">${stage}</span>
        <div class="muted" style="margin-top:6px">
          ${c.phone ? `<a class="tel" href="tel:${esc(c.phone)}">${esc(c.phone)}</a> · ` : ""}${esc(c.deal_group || "—")} · مشاور: ${esc(c.consultant?.full_name || "—")}
        </div>
        <div class="muted">${esc(c.requirement || "")}${c.budget ? " · " + esc(c.budget) : ""}</div>
        <div class="row-actions">
          ${can ? `<button data-advance="${c.id}" data-stage="${c.current_stage || "contact"}">ثبت نتیجه ${stage}</button>` : ""}
          ${admin() && c.status !== "won" ? `<button data-reassign="${c.id}" class="ok">ارجاع</button>` : ""}
          ${admin() && c.status === "lost" ? `<button data-reactivate="${c.id}" class="ok">فعال‌سازی مجدد</button>` : ""}
          <button data-history="${c.id}">تاریخچه</button>
        </div>
      </article>`;
  }).join("") || `<p class="muted">موردی نیست.</p>`;
}

document.addEventListener("input", e => { if (e.target.id === "clientSearch") renderClients(); });
document.addEventListener("change", e => {
  if (["clientDealFilter", "clientStatusFilter"].includes(e.target.id)) renderClients();
});

$("#clientList").addEventListener("click", e => {
  const adv = e.target.closest("[data-advance]");
  if (adv) return openResultModal(adv.dataset.advance, adv.dataset.stage);
  const re = e.target.closest("[data-reassign]");
  if (re) return openAssign(re.dataset.reassign);
  const ra = e.target.closest("[data-reactivate]");
  if (ra) return handleReactivate(ra.dataset.reactivate);
  const hi = e.target.closest("[data-history]");
  if (hi) return showHistory(hi.dataset.history);
});

// ---------- مودال ثبت نتیجه ----------
function openResultModal(clientId, fromStage) {
  resultCtx = { clientId, fromStage };
  $("#rmTitle").textContent = `ثبت نتیجه ${stages[fromStage]}`;
  $("#rmInfo").textContent = `در حالت موفق، مشتری به مرحله «${stages[nextStage[fromStage]]}» می‌رود.`;
  $("#rmReason").innerHTML = (lossReasons[fromStage] || ["سایر"]).map(r => `<option>${esc(r)}</option>`).join("");
  $("#rmReasonWrap").classList.add("hidden");
  $("#rmNotes").value = "";
  $("#rmOutcome").value = "success";
  $("#resultModal").classList.remove("hidden");
}
$("#rmOutcome").addEventListener("change", e => {
  $("#rmReasonWrap").classList.toggle("hidden", e.target.value === "success");
});
$("#rmCancel").onclick = () => { $("#resultModal").classList.add("hidden"); resultCtx = null; };

$("#resultForm").onsubmit = async e => {
  e.preventDefault();
  if (!resultCtx) return;
  const outcome = $("#rmOutcome").value;
  const from = resultCtx.fromStage, next = nextStage[from];

  if (outcome === "failed") {
    const reason = $("#rmReason").value;
    const ev = await sb.from("activity_events").insert({
      client_id: resultCtx.clientId, consultant_id: user.id,
      event_type: from, outcome: "failed", loss_reason: reason, notes: $("#rmNotes").value
    });
    if (ev.error) return bad(faErr(ev.error));
    const up = await sb.from("clients").update({ status: "lost", loss_reason: reason }).eq("id", resultCtx.clientId);
    if (up.error) return bad(faErr(up.error));
    ok(`ریزش ثبت شد — دلیل: ${reason}`);
  } else {
    const ev = await sb.from("activity_events").insert({
      client_id: resultCtx.clientId, consultant_id: user.id,
      event_type: next, outcome: "success", notes: $("#rmNotes").value
    });
    if (ev.error) return bad(faErr(ev.error));
    const newStatus = next === "contract" ? "won" : "active";
    const up = await sb.from("clients").update({ current_stage: next, status: newStatus }).eq("id", resultCtx.clientId);
    if (up.error) return bad(faErr(up.error));
    ok(`به مرحله «${stages[next]}» منتقل شد.`);
  }

  $("#resultModal").classList.add("hidden");
  resultCtx = null;
  await clients();
};

// ---------- تاریخچه مشتری ----------
async function showHistory(clientId) {
  const client = allClients.find(c => c.id === clientId);
  const { data, error } = await sb.from("activity_events")
    .select("*").eq("client_id", clientId).order("created_at", { ascending: true });
  if (error) return bad(faErr(error));

  $("#lmTitle").textContent = `تاریخچه «${client?.customer_name || ""}»`;
  $("#lmBody").innerHTML = (data || []).map(ev => `
    <div class="history-item ${ev.outcome}">
      <b>${stages[ev.event_type]} — ${ev.outcome === "success" ? "موفق ✓" : "ناموفق ✗"}</b>
      ${ev.loss_reason ? `<div class="muted">دلیل ریزش: ${esc(ev.loss_reason)}</div>` : ""}
      ${ev.notes ? `<div class="muted">${esc(ev.notes)}</div>` : ""}
      <small class="muted">${new Date(ev.created_at).toLocaleDateString("fa-IR")}</small>
    </div>`).join("") || `<p class="muted">رویدادی ثبت نشده.</p>`;
  $("#listModal").classList.remove("hidden");
}
$("#lmClose").onclick = () => $("#listModal").classList.add("hidden");

// ---------- ارجاع ----------
let assignClientId = null;
async function openAssign(clientId) {
  assignClientId = clientId;
  const client = allClients.find(c => c.id === clientId);
  const { data: agents, error } = await sb.from("profiles")
    .select("id,full_name,role").eq("is_active", true).order("full_name");
  if (error) return bad(faErr(error));

  const others = (agents || []).filter(a => a.id !== user.id);
  if (!others.length) return toast("مشاور دیگری وجود ندارد.");

  $("#assignInfo").textContent = `مشتری «${client?.customer_name}» به کدام مشاور ارجاع شود؟`;
  $("#assignSelect").innerHTML = others.map(a =>
    `<option value="${a.id}">${esc(a.full_name)} (${a.role === "admin" ? "مدیر" : "مشاور"})</option>`).join("");
  $("#assignModal").classList.remove("hidden");
}
$("#assignCancel").onclick = () => { $("#assignModal").classList.add("hidden"); assignClientId = null; };
$("#assignConfirm").onclick = async () => {
  const newId = $("#assignSelect").value;
  if (!newId || !assignClientId) return;
  const { error } = await sb.from("clients").update({ consultant_id: newId, status: "active" }).eq("id", assignClientId);
  if (error) { $("#assignModal").classList.add("hidden"); return bad(faErr(error)); }

  const client = allClients.find(c => c.id === assignClientId);
  const nt = await sb.rpc("create_notification", {
    p_user_id: newId,
    p_title: "مشتری به شما ارجاع شد",
    p_body: `مشتری «${client?.customer_name}» به شما ارجاع داده شد.`,
    p_client_id: assignClientId,
    p_request_id: null
  });

  $("#assignModal").classList.add("hidden");
  assignClientId = null;
  if (nt.error) bad("ارجاع انجام شد ولی اعلان ارسال نشد: " + faErr(nt.error));
  else ok("مشتری ارجاع داده شد.");
  await clients();
};

async function handleReactivate(clientId) {
  const { error } = await sb.from("clients").update({ status: "active", current_stage: "contact" }).eq("id", clientId);
  if (error) return bad(faErr(error));
  await sb.from("activity_events").insert({
    client_id: clientId, consultant_id: user.id, event_type: "contact", outcome: "success", notes: "فعال‌سازی مجدد توسط مدیر"
  });
  ok("مشتری دوباره فعال شد.");
  await clients();
}

// ============================================
// بانک فایل‌ها
// ============================================
let allFiles = [], fileFiltered = [];

$("#fileForm").onsubmit = async e => {
  e.preventDefault();
  const form = e.target;
  const { error } = await sb.from("properties").insert({
    owner_consultant_id: user.id,
    title: v(form, "title"), deal_group: v(form, "deal_group"),
    category: v(form, "category"), area: v(form, "area"),
    area_m2: Number(v(form, "area_m2")) || null, price_text: v(form, "price_text"),
    bedrooms: Number(v(form, "bedrooms")) || null, floor: v(form, "floor"),
    visibility: v(form, "visibility"), description: v(form, "description")
  });
  if (error) return bad(faErr(error));
  form.reset();
  await files();
  ok("فایل ثبت شد.");
};

async function files() {
  let q = sb.from("properties")
    .select("*,owner:profiles!properties_owner_consultant_id_fkey(full_name)")
    .order("created_at", { ascending: false });
  if (!admin()) q = q.eq("owner_consultant_id", user.id);
  const { data, error } = await q;
  if (error) return bad(faErr(error));
  allFiles = data || [];
  applyFileFilters();
}

function applyFileFilters() {
  const qs = ($("#fileSearch")?.value || "").trim().toLowerCase();
  const cat = $("#fileCategoryFilter")?.value || "";
  const deal = $("#fileDealFilter")?.value || "";
  fileFiltered = allFiles.filter(f =>
    (!qs || [f.title, f.area, f.price_text, f.description].some(x => (x || "").toLowerCase().includes(qs))) &&
    (!cat || f.category === cat) && (!deal || f.deal_group === deal)
  );
  renderFiles();
}

function renderFiles() {
  $("#fileList").innerHTML = fileFiltered.map(f => `
    <article>
      <b>${esc(f.title)}</b>
      ${f.visibility === "personal" ? `<span class="badge off">شخصی</span>` : `<span class="badge">مشترک</span>`}
      <span class="badge">${esc(f.deal_group || "")}</span>
      ${f.category ? `<span class="badge admin">${esc(f.category)}</span>` : ""}
      <div class="muted" style="margin-top:6px">📍 ${esc(f.area)}${f.area_m2 ? " · " + esc(f.area_m2) + " متر" : ""}${f.price_text ? " · " + esc(f.price_text) : ""}</div>
      <div class="muted">خواب: ${esc(f.bedrooms ?? "—")} · طبقه: ${esc(f.floor || "—")} · ثبت‌کننده: ${esc(f.owner?.full_name || "—")}</div>
      ${(admin() || f.owner_consultant_id === user.id) ? `<div class="row-actions"><button data-file-del="${f.id}" class="danger">حذف</button></div>` : ""}
    </article>`).join("") || `<p class="muted">فایلی نیست.</p>`;
}

document.addEventListener("input", e => { if (e.target.id === "fileSearch") applyFileFilters(); });
document.addEventListener("change", e => {
  if (["fileCategoryFilter", "fileDealFilter"].includes(e.target.id)) applyFileFilters();
});
$("#fileSearchClear").onclick = () => {
  $("#fileSearch").value = ""; $("#fileCategoryFilter").value = ""; $("#fileDealFilter").value = "";
  applyFileFilters();
};
$("#fileList").addEventListener("click", async e => {
  const btn = e.target.closest("[data-file-del]");
  if (!btn || !confirm("این فایل حذف شود؟")) return;
  const { error } = await sb.from("properties").delete().eq("id", btn.dataset.fileDel);
  if (error) return bad(faErr(error));
  ok("فایل حذف شد.");
  await files();
});

// ============================================
// درخواست همکاری + نمایش پاسخ‌ها
// ============================================
let allRequests = [], responsesByReq = {};

$("#requestForm").onsubmit = async e => {
  e.preventDefault();
  const form = e.target;
  const { error } = await sb.from("cooperation_requests").insert({
    requester_id: user.id, customer_ref: v(form, "customer_ref"),
    deal_group: v(form, "deal_group"), area: v(form, "area"),
    area_m2: v(form, "area_m2"), budget: v(form, "budget"), details: v(form, "details")
  });
  if (error) return bad(faErr(error));
  form.reset();
  await requests();
  ok("درخواست همکاری ارسال شد.");
};

async function requests() {
  const { data, error } = await sb.from("cooperation_requests")
    .select("*,requester:profiles!cooperation_requests_requester_id_fkey(full_name)")
    .order("created_at", { ascending: false });
  if (error) return bad(faErr(error));
  allRequests = data || [];

  const { data: resp, error: e2 } = await sb.from("cooperation_responses")
    .select("*,responder:profiles!cooperation_responses_consultant_id_fkey(full_name)");
  if (!e2) {
    responsesByReq = {};
    (resp || []).forEach(r => (responsesByReq[r.request_id] ??= []).push(r));
  }
  renderRequests();
}

function renderRequests() {
  $("#requestList").innerHTML = allRequests.map(r => {
    const resp = responsesByReq[r.id] || [];
    const mine = r.requester_id === user.id;
    const already = resp.some(x => x.consultant_id === user.id);
    return `
      <article>
        <b>${esc(r.deal_group || "")} · ${esc(r.area)}</b>
        <span class="badge">${resp.length} پاسخ</span>
        <div class="muted" style="margin-top:6px">${esc(r.area_m2 || "—")} متر · ${esc(r.budget)}${r.details ? " · " + esc(r.details) : ""}</div>
        <small class="muted">درخواست‌کننده: ${esc(r.requester?.full_name || "—")} · ${new Date(r.created_at).toLocaleDateString("fa-IR")}</small>
        <div class="row-actions">
          ${resp.length ? `<button data-show-resp="${r.id}">مشاهده پاسخ‌ها (${resp.length})</button>` : ""}
          ${!mine && !already ? `<button data-i-have="${r.id}" class="ok">من فایل دارم</button>` : ""}
          ${mine || admin() ? `<button data-req-del="${r.id}" class="danger">حذف</button>` : ""}
        </div>
      </article>`;
  }).join("") || `<p class="muted">درخواستی نیست.</p>`;
}

$("#requestList").onclick = async e => {
  const have = e.target.closest("[data-i-have]");
  if (have) {
    const rid = have.dataset.iHave;
    const ins = await sb.from("cooperation_responses").insert({
      request_id: rid, consultant_id: user.id, message: "برای این درخواست فایل دارم."
    });
    if (ins.error) return bad(faErr(ins.error));

    const req = allRequests.find(r => r.id === rid);
    if (req && req.requester_id !== user.id) {
      const nt = await sb.rpc("create_notification", {
        p_user_id: req.requester_id,
        p_title: "پاسخ جدید به درخواست همکاری",
        p_body: `${profile.full_name} برای درخواست «${req.customer_ref}» (${req.area}) اعلام آمادگی کرد.`,
        p_client_id: null,
        p_request_id: rid
      });
      if (nt.error) bad("اعلان ارسال نشد: " + faErr(nt.error));
    }
    ok("اعلام آمادگی ثبت شد.");
    return requests();
  }

  const show = e.target.closest("[data-show-resp]");
  if (show) {
    const req = allRequests.find(r => r.id === show.dataset.showResp);
    const resp = responsesByReq[show.dataset.showResp] || [];
    $("#lmTitle").textContent = `پاسخ‌های درخواست «${req?.customer_ref || ""}»`;
    $("#lmBody").innerHTML = resp.map(r => `
      <div class="history-item success">
        <b>${esc(r.responder?.full_name || "مشاور")}</b>
        ${r.message ? `<div class="muted">${esc(r.message)}</div>` : ""}
        <small class="muted">${new Date(r.created_at).toLocaleDateString("fa-IR")}</small>
      </div>`).join("") || `<p class="muted">پاسخی نیست.</p>`;
    $("#listModal").classList.remove("hidden");
    return;
  }

  const del = e.target.closest("[data-req-del]");
  if (del && confirm("این درخواست حذف شود؟")) {
    const { error } = await sb.from("cooperation_requests").delete().eq("id", del.dataset.reqDel);
    if (error) return bad(faErr(error));
    ok("درخواست حذف شد.");
    await requests();
  }
};

// ============================================
// گزارش عملکرد + CSV
// ============================================
let reportRows = [];

async function reports() {
  const period = $("#reportPeriod")?.value || "7";
  let q = sb.from("activity_events")
    .select("consultant_id,event_type,outcome,loss_reason,created_at,profiles:profiles!activity_events_consultant_id_fkey(full_name)");
  if (period !== "all") {
    const since = new Date(Date.now() - Number(period) * 864e5).toISOString();
    q = q.gte("created_at", since);
  }
  if (!admin()) q = q.eq("consultant_id", user.id);

  const { data, error } = await q.order("created_at", { ascending: false });
  if (error) return bad(faErr(error));

  const metrics = {};
  (data || []).forEach(item => {
    const row = metrics[item.consultant_id] ??= {
      name: item.profiles?.full_name || "مشاور",
      contact: 0, visit: 0, meeting: 0, contract: 0, losses: {}
    };
    if (item.event_type in row) row[item.event_type]++;
    if (item.outcome === "failed" && item.loss_reason)
      row.losses[`${stages[item.event_type]} → ${item.loss_reason}`] = (row.losses[`${stages[item.event_type]} → ${item.loss_reason}`] || 0) + 1;
  });

  reportRows = Object.values(metrics);
  const pct = (n, d) => d ? Math.round(100 * n / d) : 0;

  $("#reportList").innerHTML = reportRows.map(m => {
    const lossLines = Object.entries(m.losses).map(([k, n]) => `<li>${esc(k)}: ${n}</li>`).join("");
    return `
      <article>
        <b>${esc(m.name)}</b>
        <ul style="margin:6px 0;padding-inline-start:20px">
          <li>تماس/مراجعه: ${m.contact}</li>
          <li>بازدید: ${m.visit} (تبدیل ${pct(m.visit, m.contact)}٪)</li>
          <li>نشست: ${m.meeting} (تبدیل ${pct(m.meeting, m.visit)}٪)</li>
          <li>قرارداد: ${m.contract} (تبدیل ${pct(m.contract, m.meeting)}٪)</li>
        </ul>
        ${lossLines ? `<details><summary class="muted">دلایل ریزش</summary><ul>${lossLines}</ul></details>` : ""}
      </article>`;
  }).join("") || `<p class="muted">داده‌ای ثبت نشده است.</p>`;
}

$("#reportPeriod").addEventListener("change", reports);

$("#exportCsv").onclick = () => {
  if (!reportRows.length) return toast("داده‌ای برای خروجی نیست.");
  const pct = (n, d) => d ? Math.round(100 * n / d) : 0;
  const head = ["مشاور", "تماس/مراجعه", "بازدید", "نشست", "قرارداد", "تبدیل تماس به بازدید %", "تبدیل بازدید به نشست %", "تبدیل نشست به قرارداد %"];
  const lines = [head.join(",")];
  reportRows.forEach(m => lines.push([
    `"${m.name}"`, m.contact, m.visit, m.meeting, m.contract,
    pct(m.visit, m.contact), pct(m.meeting, m.visit), pct(m.contract, m.meeting)
  ].join(",")));

  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "گزارش-عملکرد.csv";
  a.click();
  URL.revokeObjectURL(a.href);
};

// ============================================
// مدیریت کاربران
// ============================================
let allUsers = [];

async function adminStats() {
  const tables = ["clients", "properties", "cooperation_requests"];
  const results = await Promise.all(tables.map(t => sb.from(t).select("*", { count: "exact", head: true })));
  const labels = { clients: "مشتریان", properties: "فایل‌ها", cooperation_requests: "درخواست همکاری" };
  const cards = results.map((r, i) =>
    `<article><small>${labels[tables[i]]}</small><b>${r.count ?? 0}</b></article>`).join("");
  const usersRes = await sb.from("profiles").select("*", { count: "exact", head: true }).eq("is_active", true);
  $("#adminStats").innerHTML = cards + `<article><small>کاربران فعال</small><b>${usersRes.count ?? 0}</b></article>`;
}

async function loadUsers() {
  const { data, error } = await sb.from("profiles")
    .select("id,full_name,role,is_active,created_at").order("full_name");
  if (error) return bad(faErr(error));
  allUsers = data || [];
  renderUsers();
}

function renderUsers() {
  const qs = ($("#userSearch")?.value || "").trim().toLowerCase();
  const roleFilter = $("#roleFilter")?.value || "";
  const filtered = allUsers.filter(u =>
    (!qs || (u.full_name || "").toLowerCase().includes(qs)) &&
    (!roleFilter || u.role === roleFilter)
  );

  $("#userList").innerHTML = filtered.map(u => `
    <article>
      <b>${esc(u.full_name || "بدون نام")}</b>
      <span class="badge ${u.role === "admin" ? "admin" : ""}">${u.role === "admin" ? "مدیر" : "مشاور"}</span>
      <span class="badge ${u.is_active ? "won" : "off"}">${u.is_active ? "فعال" : "غیرفعال"}</span>
      <div class="row-actions">
        ${u.id !== user.id && !u.is_active ? `<button data-action="activate" data-id="${u.id}" class="ok">فعال‌سازی</button>` : ""}
        ${u.id !== user.id && u.is_active ? `<button data-action="deactivate" data-id="${u.id}" class="danger">غیرفعال کردن</button>` : ""}
        ${u.id !== user.id ? `<button data-action="role" data-id="${u.id}" data-role="${u.role === "admin" ? "agent" : "admin"}">${u.role === "admin" ? "تبدیل به مشاور" : "ارتقا به مدیر"}</button>` : ""}
      </div>
    </article>`).join("") || `<p class="muted">کاربری یافت نشد.</p>`;
}

async function users() {
  if (!admin()) return toast("دسترسی ندارید.");
  await adminStats();
  await loadUsers();
}

document.addEventListener("input", e => { if (e.target.id === "userSearch") renderUsers(); });
document.addEventListener("change", e => { if (e.target.id === "roleFilter") renderUsers(); });
$("#refreshUsers").onclick = () => users();

$("#userList").onclick = async e => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const { action, id } = btn.dataset;

  if (action === "activate" || action === "deactivate") {
    const active = action === "activate";
    const { error } = await sb.from("profiles").update({ is_active: active }).eq("id", id);
    if (error) return bad(faErr(error));
    ok(active ? "کاربر فعال شد ✅" : "کاربر غیرفعال شد.");
    await loadUsers();
  }

  if (action === "role") {
    const newRole = btn.dataset.role;
    if (!confirm(`نقش کاربر به «${newRole === "admin" ? "مدیر" : "مشاور"}» تغییر کند؟`)) return;
    const { error } = await sb.from("profiles").update({ role: newRole }).eq("id", id);
    if (error) return bad(faErr(error));
    ok("نقش تغییر کرد.");
    await loadUsers();
  }

};

// ============================================
// اعلان‌ها
// ============================================
async function loadNotifications() {
  if (!user) return;
  const { data, error } = await sb.from("notifications")
    .select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20);
  if (error) return;
  notifs = data || [];
  renderNotifications();
}

function renderNotifications() {
  const unread = notifs.filter(n => !n.is_read).length;
  const badge = $("#notifCount");
  badge.textContent = unread;
  badge.style.display = unread ? "inline-flex" : "none";

  $("#notifPanel").innerHTML = notifs.map(n => `
    <div data-notif="${n.id}" class="${n.is_read ? "" : "unread"}">
      <b>${esc(n.title)}</b>
      <div class="muted" style="font-size:11.5px">${esc(n.body || "")}</div>
      <small class="muted">${new Date(n.created_at).toLocaleDateString("fa-IR")}</small>
    </div>`).join("") || `<div class="muted" style="padding:8px">اعلانی نیست</div>`;
}

$("#notifBtn").onclick = e => { e.stopPropagation(); $("#notifPanel").classList.toggle("hidden"); };
document.addEventListener("click", e => {
  if (!e.target.closest(".notif-wrap")) $("#notifPanel").classList.add("hidden");
});
$("#notifPanel").onclick = async e => {
  const el = e.target.closest("[data-notif]");
  if (!el) return;
  await sb.from("notifications").update({ is_read: true }).eq("id", el.dataset.notif);
  loadNotifications();
};

start();
// ============================================
// بایگانی قراردادهای اجاره
// ============================================
let rentalRows = [];
async function rentals() {
  if (!user) return;
  let q = sb.from('rental_contracts').select('*,creator:profiles!rental_contracts_created_by_fkey(full_name)').order('end_date');
  if (!admin()) q = q.eq('created_by', user.id);
  const { data, error } = await q;
  if (error) {
    $('#rentalList').innerHTML = `<p class="error-text">${esc(faErr(error))}<br>اگر جدول قراردادها هنوز ساخته نشده، فایل SQL همراه بسته باید در Supabase اجرا شود.</p>`;
    return;
  }
  rentalRows = data || [];
  renderRentals();
}
function renderRentals() {
  const q = ($('#rentalSearch')?.value || '').trim().toLowerCase();
  const st = $('#rentalStatus')?.value || 'active';
  const today = new Date(); today.setHours(0,0,0,0);
  const rows = rentalRows.filter(r => {
    const hay = [r.property_title,r.property_address,r.landlord_name,r.tenant_name,r.tenant_phone].join(' ').toLowerCase();
    return (!q || hay.includes(q)) && (st === 'all' || r.status === st);
  });
  $('#rentalList').innerHTML = rows.map(r => {
    const end = new Date(r.end_date + 'T00:00:00');
    const days = Math.ceil((end - today)/86400000);
    const label = r.status !== 'active' ? (r.status === 'ended' ? 'پایان‌یافته' : 'لغوشده') : (days < 0 ? 'سررسید گذشته' : days <= 30 ? `نزدیک سررسید · ${days} روز` : `فعال · ${days} روز مانده`);
    return `<article><b>${esc(r.property_title)}</b><span class="badge ${r.status === 'active' && days <= 30 ? 'off' : 'won'}">${label}</span>
      <small>مستأجر: ${esc(r.tenant_name)} · موجر: ${esc(r.landlord_name || '—')}</small>
      <small>رهن: ${Number(r.deposit_amount||0).toLocaleString('fa-IR')} · اجاره: ${Number(r.monthly_rent||0).toLocaleString('fa-IR')}</small>
      <small>شروع: ${new Date(r.start_date+'T00:00:00').toLocaleDateString('fa-IR')} · پایان: ${new Date(r.end_date+'T00:00:00').toLocaleDateString('fa-IR')}</small>
      ${r.property_address ? `<small>آدرس: ${esc(r.property_address)}</small>` : ''}
      ${admin() ? `<div class="row-actions"><button data-rental-end="${r.id}" class="ghost-btn-dark">ثبت پایان قرارداد</button><button data-rental-del="${r.id}" class="danger">حذف</button></div>` : ''}
    </article>`;
  }).join('') || '<p class="muted">قراردادی با این مشخصات پیدا نشد.</p>';
}
$('#rentalForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.currentTarget;
  const start = f.elements.start_date.value, end = f.elements.end_date.value;
  if (end < start) return bad('تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.');
  const payload = {
    created_by:user.id, property_title:v(f,'property_title'), property_address:v(f,'property_address'),
    landlord_name:v(f,'landlord_name'), landlord_phone:v(f,'landlord_phone'), tenant_name:v(f,'tenant_name'),
    tenant_phone:v(f,'tenant_phone'), deposit_amount:Number(v(f,'deposit_amount')||0), monthly_rent:Number(v(f,'monthly_rent')||0),
    start_date:start, end_date:end, notes:v(f,'notes')
  };
  const { error } = await sb.from('rental_contracts').insert(payload);
  if (error) return bad(faErr(error));
  f.reset(); ok('قرارداد در بایگانی ثبت شد.'); await rentals();
};
$('#rentalSearch').addEventListener('input', renderRentals);
$('#rentalStatus').addEventListener('change', renderRentals);
$('#refreshRentals').onclick = rentals;
$('#rentalList').onclick = async e => {
  const del=e.target.closest('[data-rental-del]'), ended=e.target.closest('[data-rental-end]');
  if (del) {
    if (!confirm('این قرارداد از بایگانی حذف شود؟')) return;
    const {error}=await sb.from('rental_contracts').delete().eq('id',del.dataset.rentalDel);
    if(error) return bad(faErr(error)); ok('قرارداد حذف شد.'); await rentals();
  }
  if (ended) {
    const {error}=await sb.from('rental_contracts').update({status:'ended'}).eq('id',ended.dataset.rentalEnd);
    if(error) return bad(faErr(error)); ok('وضعیت قرارداد پایان‌یافته شد.'); await rentals();
  }
};

// فرم افزودن کاربر از طریق Edge Function امن Supabase
$('#adminCreateUserForm').onsubmit = async e => {
  e.preventDefault();
  if (!admin()) return bad('دسترسی ندارید.');
  const f=e.currentTarget;
  const {data:{session}}=await sb.auth.getSession();
  const {data,error}=await sb.functions.invoke('admin-create-user', {
    body:{full_name:v(f,'full_name'),email:v(f,'email'),password:v(f,'password')},
    headers:{Authorization:`Bearer ${session?.access_token||''}`}
  });
  if(error) return bad('ایجاد حساب انجام نشد. تابع امن admin-create-user باید در Supabase مستقر شود. '+faErr(error));
  f.reset(); ok('حساب مشاور ایجاد شد.'); await loadUsers();
};

// اتصال تب جدید به ناوبری اصلی
const originalTab = tab;
tab = function(name) { originalTab(name); if(name === 'rentals') rentals(); };
