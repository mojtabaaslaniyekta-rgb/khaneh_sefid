"use strict";

// ============================================
// تنظیمات Supabase
// ============================================
const SUPABASE_URL = "https://eeyzxfevugwigumovclw.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_xzX_sBZpYf4QD4PgA7G6gQ_GuYE0UUF";

let sb = null, user = null, profile = null, pollTimer = null, attendancePollTimer = null, notifs = [];
let resultCtx = null;

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const v = (form, key) => { const raw=new FormData(form).get(key)?.toString().trim()||""; const el=form?.elements?.[key]; return el?.matches?.('[data-group-number],input[type=number]') ? latinDigits(raw).replace(/[^0-9.-]/g,'') : raw; };
const parseLocalNumber = value => { const n=Number(latinDigits(String(value??'')).replace(/[^0-9.-]/g,'')); return Number.isFinite(n)?n:0; };
const formatSlashNumber = value => { const raw=String(value??''); const digits=latinDigits(raw).replace(/[^0-9]/g,''); return digits.replace(/\B(?=(\d{3})+(?!\d))/g,'/').replace(/[0-9]/g,d=>'۰۱۲۳۴۵۶۷۸۹'[Number(d)]); };
const formatNumericDisplay = value => /^[0-9۰-۹٠-٩/.,٬\s-]+$/.test(String(value??'')) && String(value??'').trim() ? formatSlashNumber(value) : String(value??'');
const pricePerMeterDisplay = (total,area) => { const p=parseLocalNumber(total),a=parseLocalNumber(area); return p>0&&a>0 ? 'قیمت هر متر: '+Math.round(p/a).toLocaleString('fa-IR')+' تومان' : ''; };
document.addEventListener('input',e=>{const el=e.target;if(el.matches('[data-group-number],input[type=number]') || (el.matches('[data-money-text]') && /^[\s۰-۹٠-٩0-9/.,٬-]+$/.test(el.value))){const pos=el.selectionStart;const before=el.value.length;el.value=formatSlashNumber(el.value);const diff=el.value.length-before;try{el.setSelectionRange(Math.max(0,pos+diff),Math.max(0,pos+diff));}catch(_){}}});
// قیمت هر متر به‌صورت خودکار برای فرم‌های ثبت/ویرایش فایل و فرم‌های زونکن فروش
(function initAutoPricePerMeter(){
 const number = x => Number(latinDigits(String(x??'')).replace(/[^0-9.-]/g,''))||0;
 const money = n => Math.round(n).toLocaleString('fa-IR')+' تومان';
 function update(form){
   if(!form)return;
   const price=form.elements.price_text || form.elements.price;
   const area=form.elements.area_m2 || form.elements.area || form.elements.land_area;
   const output=form.querySelector('[data-price-per-meter]') || (price?.closest('label')?.querySelector('[data-price-per-meter]'));
   if(!price || !area || !output)return;
   const p=number(price.value), a=number(area.value);
   output.textContent=(p>0&&a>0)?'قیمت هر متر: '+money(p/a):'قیمت هر متر: —';
 }
 document.addEventListener('input',e=>{const form=e.target.closest('form');if(form)update(form);});
 document.addEventListener('change',e=>{const form=e.target.closest('form');if(form)update(form);});
 document.addEventListener('focusin',e=>{const form=e.target.closest('form');if(!form)return;const price=form.elements.price_text||form.elements.price;const area=form.elements.area_m2||form.elements.area||form.elements.land_area;if(!price||!area||form.querySelector('[data-price-per-meter]'))return;const label=price.closest('label');if(label){const hint=document.createElement('small');hint.className='price-per-meter';hint.dataset.pricePerMeter='';hint.textContent='قیمت هر متر: —';label.appendChild(hint);}update(form);});
})();

const admin = () => profile?.role === "admin";
const internalManager = () => profile?.role === "internal_manager";
const canManageFiles = () => admin() || internalManager();
const faNames = { soleymani:"سلیمانی", meraj:"معراج", rohani:"روحانی" };
const displayName = name => faNames[String(name||"").trim().toLowerCase()] || name || "بدون نام";
const tel = (n, label=null) => { const raw=String(n ?? "").trim(); const normalized=latinDigits(raw).replace(/[^0-9+]/g, ""); return normalized ? `<a class="tel" href="tel:${esc(normalized)}">${esc(label ?? raw)}</a>` : esc(label ?? raw); };

const jalaliFmt = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', {timeZone:'Asia/Tehran', year:'numeric', month:'numeric', day:'numeric'});
const jalaliDisplayFmt = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {timeZone:'Asia/Tehran', year:'numeric', month:'2-digit', day:'2-digit'});
const formatTimestampJalali = value => value ? jalaliDisplayFmt.format(new Date(value)) : '—';
const formatDateTimeJalali = value => value ? new Intl.DateTimeFormat('fa-IR-u-ca-persian',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).format(new Date(value)) : '—';
const jalaliParts = date => Object.fromEntries(jalaliFmt.formatToParts(date).filter(x=>['year','month','day'].includes(x.type)).map(x=>[x.type,Number(x.value)]));
const latinDigits = s => String(s??'').replace(/[۰-۹٠-٩]/g,ch=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)>=0?String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)):String('٠١٢٣٤٥٦٧٨٩'.indexOf(ch)));
const persianDigits = s => String(s??'').replace(/[0-9]/g,d=>'۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
function jalaliTodayParts(){ return jalaliParts(new Date()); }
function jalaliToday(){ const p=jalaliTodayParts(); return persianDigits(`${p.year}/${String(p.month).padStart(2,'0')}/${String(p.day).padStart(2,'0')}`); }
function jalaliMonthToday(){ const p=jalaliTodayParts(); return persianDigits(`${p.year}/${String(p.month).padStart(2,'0')}`); }
function jalaliToIso(value){
  const raw=latinDigits(value).trim().replace(/[.\-]/g,'/');
  const m=raw.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/); if(!m) throw new Error('تاریخ شمسی را به شکل ۱۴۰۵/۰۹/۲۹ وارد کنید.');
  const [jy,jm,jd]=m.slice(1).map(Number); if(jm<1||jm>12||jd<1||jd>31) throw new Error('تاریخ شمسی معتبر نیست.');
  const key=`${jy}/${jm}/${jd}`; if(jalaliToIso.cache.has(key)) return jalaliToIso.cache.get(key);
  const start=Date.UTC(jy+621,2,18);
  for(let i=0;i<380;i++){
    const d=new Date(start+i*86400000),p=jalaliParts(d);
    if(p.year===jy&&p.month===jm&&p.day===jd){const iso=d.toISOString().slice(0,10);jalaliToIso.cache.set(key,iso);return iso;}
  }
  throw new Error('این تاریخ در تقویم شمسی معتبر نیست.');
}
jalaliToIso.cache=new Map();
function isoToJalali(value){
  if(!value)return '';
  const m=String(value).slice(0,10).match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!m)return String(value);
  const p=jalaliParts(new Date(Date.UTC(+m[1],+m[2]-1,+m[3])));
  return persianDigits(`${p.year}/${String(p.month).padStart(2,'0')}/${String(p.day).padStart(2,'0')}`);
}
function jalaliMonthBounds(value){
  const raw=latinDigits(value).trim().replace(/[.\-]/g,'/');const m=raw.match(/^(\d{4})\/(\d{1,2})$/);if(!m)throw new Error('ماه شمسی را به شکل ۱۴۰۵/۰۹ وارد کنید.');
  const y=+m[1],mo=+m[2];if(mo<1||mo>12)throw new Error('ماه شمسی معتبر نیست.');
  const start=jalaliToIso(`${y}/${mo}/01`);const next=mo===12?jalaliToIso(`${y+1}/01/01`):jalaliToIso(`${y}/${mo+1}/01`);
  const endDate=new Date(`${next}T00:00:00Z`);endDate.setUTCDate(endDate.getUTCDate()-1);
  return {start,end:endDate.toISOString().slice(0,10),label:`${y}/${String(mo).padStart(2,'0')}`};
}
function jalaliYearBounds(){const y=jalaliTodayParts().year;const start=jalaliToIso(`${y}/01/01`),next=jalaliToIso(`${y+1}/01/01`);const d=new Date(`${next}T00:00:00Z`);d.setUTCDate(d.getUTCDate()-1);return {start,end:d.toISOString().slice(0,10)};}
// انتخاب‌گر تقویم شمسی واقعی؛ تمام ورودی‌های تاریخ با لمس، تقویم باز می‌کنند.
let jalaliPickerState=null;
function jalaliMonthLength(y,m){try{jalaliToIso(`${y}/${m}/31`);return 31;}catch(_){try{jalaliToIso(`${y}/${m}/30`);return 30;}catch(__){return 29;}}}
function ensureJalaliPicker(){let el=$('#jalaliDatePicker');if(el)return el;el=document.createElement('div');el.id='jalaliDatePicker';el.className='jalali-picker hidden';el.setAttribute('dir','rtl');document.body.appendChild(el);return el;}
function renderJalaliPicker(){const pop=ensureJalaliPicker(),st=jalaliPickerState;if(!st)return;const first=jalaliToIso(`${st.y}/${st.m}/01`);const wd=(new Date(first+'T12:00:00Z').getUTCDay()+1)%7;const count=jalaliMonthLength(st.y,st.m);const names=['ش','ی','د','س','چ','پ','ج'];let cells=names.map(n=>`<span class="jp-week">${n}</span>`).join('');for(let i=0;i<wd;i++)cells+='<span></span>';for(let d=1;d<=count;d++){const val=`${st.y}/${String(st.m).padStart(2,'0')}/${String(d).padStart(2,'0')}`;cells+=`<button type="button" class="jp-day ${latinDigits(st.input.value)===val?'selected':''}" data-jp-day="${d}">${new Intl.NumberFormat('fa-IR').format(d)}</button>`;}pop.innerHTML=`<div class="jp-head"><button type="button" data-jp-prev aria-label="ماه قبل">‹</button><b>${new Intl.DateTimeFormat('fa-IR-u-ca-persian',{month:'long'}).format(new Date(first+'T12:00:00Z'))} ${new Intl.NumberFormat('fa-IR').format(st.y)}</b><button type="button" data-jp-next aria-label="ماه بعد">›</button></div><div class="jp-grid">${cells}</div><div class="jp-foot"><button type="button" data-jp-today>امروز</button><button type="button" data-jp-close>بستن</button></div>`;const r=st.input.getBoundingClientRect();pop.style.top=`${Math.min(window.scrollY+r.bottom+6,window.scrollY+window.innerHeight-300)}px`;pop.style.left=`${Math.max(8,Math.min(window.scrollX+r.left,window.scrollX+window.innerWidth-280))}px`;pop.classList.remove('hidden');}
function openJalaliPicker(input){if(!input||input.disabled)return;let y,m;const raw=latinDigits(input.value||jalaliToday()).replace(/[.\\-]/g,'/').split('/');if(raw.length===3&&+raw[1]>=1&&+raw[1]<=12){y=+raw[0];m=+raw[1];}else{const t=jalaliTodayParts();y=t.year;m=t.month;}jalaliPickerState={input,y,m};renderJalaliPicker();}
function openJalaliMonthPicker(input){const raw=latinDigits(input.value||jalaliMonthToday()).split('/');let y=+raw[0],m=+raw[1]||1;if(!y)y=jalaliTodayParts().year;jalaliPickerState={input,y,m,monthOnly:true};const pop=ensureJalaliPicker();const months=['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];pop.innerHTML=`<div class="jp-head"><button type="button" data-jp-prev aria-label="سال قبل">‹</button><b>${new Intl.NumberFormat('fa-IR').format(y)}</b><button type="button" data-jp-next aria-label="سال بعد">›</button></div><div class="jp-month-grid">${months.map((name,i)=>`<button type="button" class="jp-month ${m===i+1?'selected':''}" data-jp-month="${i+1}">${name}</button>`).join('')}</div><div class="jp-foot"><button type="button" data-jp-close>بستن</button></div>`;const r=input.getBoundingClientRect();pop.style.top=`${window.scrollY+r.bottom+6}px`;pop.style.left=`${Math.max(8,Math.min(window.scrollX+r.left,window.scrollX+window.innerWidth-280))}px`;pop.classList.remove('hidden');}
document.addEventListener('focusin',e=>{if(e.target.matches('[data-jalali-date]')){e.target.readOnly=true;e.target.setAttribute('aria-haspopup','dialog');openJalaliPicker(e.target);}else if(e.target.matches('[data-jalali-month]')){e.target.readOnly=true;e.target.setAttribute('aria-haspopup','dialog');openJalaliMonthPicker(e.target);}});
document.addEventListener('click',e=>{const pop=$('#jalaliDatePicker');if(!pop)return;const b=e.target.closest('[data-jp-day],[data-jp-month],[data-jp-prev],[data-jp-next],[data-jp-today],[data-jp-close]');if(!b){if(!e.target.matches('[data-jalali-date]')&&!pop.contains(e.target))pop.classList.add('hidden');return;}if(!jalaliPickerState)return;const st=jalaliPickerState;if(b.hasAttribute('data-jp-prev')||b.hasAttribute('data-jp-next')){if(st.monthOnly){st.y+=b.hasAttribute('data-jp-next')?1:-1;openJalaliMonthPicker(st.input);return;}st.m+=b.hasAttribute('data-jp-next')?1:-1;if(st.m<1){st.m=12;st.y--;}if(st.m>12){st.m=1;st.y++;}renderJalaliPicker();return;}let val;if(st.monthOnly&&b.hasAttribute('data-jp-month')){st.input.value=persianDigits(`${st.y}/${String(+b.dataset.jpMonth).padStart(2,'0')}`);st.input.dispatchEvent(new Event('change',{bubbles:true}));pop.classList.add('hidden');return;}if(b.hasAttribute('data-jp-today'))val=jalaliToday();else if(b.hasAttribute('data-jp-day'))val=`${st.y}/${String(st.m).padStart(2,'0')}/${String(+b.dataset.jpDay).padStart(2,'0')}`;if(val){st.input.value=persianDigits(val);st.input.dispatchEvent(new Event('change',{bubbles:true}));pop.classList.add('hidden');}else pop.classList.add('hidden');});
document.addEventListener('click',e=>{const el=e.target.closest('[data-jalali-date],[data-jalali-month]');if(el){e.preventDefault();el.matches('[data-jalali-month]')?openJalaliMonthPicker(el):openJalaliPicker(el);}});

// حساب‌های ویژه: سلیمانی مدیر نهایی؛ مجتبی تا زمان تحویل مدیر موقت باقی می‌ماند.
const MOJTABA_ID = "8424b8c5-a198-4478-a5fe-225e9b22b8fb";
const SULEYMANI_ID = "fd9b4580-05cf-4a81-b70c-caebd1cb19cc";
const isSoleymani = () => user?.id === SULEYMANI_ID && admin();
const OFFICE_BANK_DETAILS = window.OFFICE_BANK_DETAILS || {
  blue:{card:"6219861907512726",iban:"IR470560611828005155780501"},
  melli:{card:"6037997218399997",iban:"IR100170000000207530356007"},
  mellat:{card:"6104337182777944",iban:"IR040120010000001782591078"}
};
const bankDigits = value => String(value || "").replace(/[^0-9]/g, "");
const formatCard = value => bankDigits(value).replace(/(\d{4})(?=\d)/g, "$1/");
const formatIban = value => { const raw=String(value||"").replace(/[^a-zA-Z0-9]/g, "").toUpperCase(); return raw.replace(/(.{4})/g, "$1/").replace(/\/$/, ""); };
async function copyBankValue(value){
  const raw=String(value||"").replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  if(!raw) return bad("شماره‌ای برای کپی وجود ندارد.");
  try {
    if(navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(raw);
    else { const area=document.createElement("textarea"); area.value=raw; area.style.position="fixed"; area.style.opacity="0"; document.body.appendChild(area); area.select(); const copied=document.execCommand("copy"); area.remove(); if(!copied) throw new Error("copy failed"); }
    ok("شماره با موفقیت کپی شد.");
  } catch(e) { bad("کپی خودکار انجام نشد؛ شماره را انتخاب و کپی کنید."); }
}
let officeBankData = {
  blue:{bank_name:'بلو',card_number:'6219861907512726',iban:'IR470560611828005155780501'},
  melli:{bank_name:'ملی',card_number:'6037997218399997',iban:'IR100170000000207530356007'},
  mellat:{bank_name:'ملت',card_number:'6104337182777944',iban:'IR040120010000001782591078'}
};
function renderOfficeBankDetails(){
  const ids={blue:['bankBlueCard','bankBlueIban','bankBlueName'],melli:['bankMelliCard','bankMelliIban','bankMelliName'],mellat:['bankMellatCard','bankMellatIban','bankMellatName']};
  Object.entries(ids).forEach(([key,[cardId,ibanId,nameId]])=>{const d=officeBankData[key]||{};const c=document.getElementById(cardId),i=document.getElementById(ibanId),n=document.getElementById(nameId);if(c)c.textContent=d.card_number?formatCard(d.card_number):'شماره کارت ثبت نشده';if(i)i.textContent=d.iban?formatIban(d.iban):'شماره شبا ثبت نشده';if(n)n.textContent=d.bank_name||'نام بانک';});
  const editBtn=$('#editOfficeBanks'); if(editBtn)editBtn.classList.toggle('hidden',!admin());
  const section=$('#officeBankAccounts');
  if(section&&!section.dataset.copyReady){section.dataset.copyReady='1';section.addEventListener('click',e=>{const btn=e.target.closest('[data-copy-bank]');if(!btn)return;const [bank,kind]=btn.dataset.copyBank.split('-');copyBankValue(officeBankData[bank]?.[kind==='card'?'card_number':'iban']);});}
}
async function loadOfficeBankDetails(){
  renderOfficeBankDetails();
  const {data,error}=await sb.from('office_bank_accounts').select('bank_code,bank_name,card_number,iban');
  if(error){console.warn('office_bank_accounts:',error.message);return;}
  (data||[]).forEach(row=>{if(officeBankData[row.bank_code])officeBankData[row.bank_code]={bank_name:row.bank_name,card_number:row.card_number||'',iban:row.iban||''};});
  renderOfficeBankDetails();
}
function openOfficeBankEditor(){const f=$('#officeBankEditForm');if(!f)return;Object.entries(officeBankData).forEach(([k,d])=>{f.elements[k+'_bank_name'].value=d.bank_name||'';f.elements[k+'_card'].value=d.card_number||'';f.elements[k+'_iban'].value=d.iban||'';});f.classList.remove('hidden');}
$('#editOfficeBanks')?.addEventListener('click',()=>{if(!admin())return bad('فقط مدیر اصلی اجازه ویرایش دارد.');openOfficeBankEditor();});
$('#cancelOfficeBankEdit')?.addEventListener('click',()=>$('#officeBankEditForm')?.classList.add('hidden'));
$('#officeBankEditForm')?.addEventListener('submit',async e=>{
  e.preventDefault();if(!admin())return bad('فقط مدیر اصلی اجازه ویرایش دارد.');const f=e.currentTarget;
  const rows=['blue','melli','mellat'].map(k=>({bank_code:k,bank_name:String(f.elements[k+'_bank_name'].value||'').trim(),card_number:latinDigits(f.elements[k+'_card'].value).replace(/\D/g,'')||null,iban:f.elements[k+'_iban'].value.toUpperCase().replace(/[^A-Z0-9]/g,'')||null,updated_by:user.id,updated_at:new Date().toISOString()}));
  for(const r of rows){if(!r.bank_name)return bad('نام هر سه بانک باید وارد شود.');if(r.card_number&&r.card_number.length!==16)return bad('شماره کارت هر بانک باید ۱۶ رقم باشد.');if(r.iban&&(!/^IR[0-9]{24}$/.test(r.iban)))return bad('شماره شبا باید با IR و ۲۴ رقم وارد شود.');}
  const {error}=await sb.from('office_bank_accounts').upsert(rows,{onConflict:'bank_code'});if(error)return bad(faErr(error));
  rows.forEach(r=>officeBankData[r.bank_code]={bank_name:r.bank_name,card_number:r.card_number||'',iban:r.iban||''});renderOfficeBankDetails();f.classList.add('hidden');ok('نام بانک‌ها، شماره کارت و شبا برای همه کاربران ذخیره شد.');
});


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
  $("#who").textContent = `${displayName(profile.full_name)} · ${admin() ? "مدیر اصلی" : internalManager() ? "مدیر داخلی" : "مشاور"}`;
  const managerHeading=$("#users h2");if(managerHeading)managerHeading.textContent=internalManager()?"مدیریت فایل‌ها":"مدیریت دفتر";
  $("#adminTab").classList.toggle("hidden", !admin());
  $("#internalManagerTab")?.classList.toggle("hidden", !(internalManager() || admin()));
  if ($("#internalManagerTab")) $("#internalManagerTab").textContent = admin() ? "پنل مدیر داخلی · مشاهده" : "پنل مدیر داخلی";
  if (internalManager()) { $("#adminTab").textContent = "مدیریت فایل‌ها"; } else { $("#adminTab").textContent = "مدیریت"; }
  document.querySelectorAll('[data-admin-view="rentals"]').forEach(b => b.classList.toggle('hidden', !isSoleymani()));
  if (internalManager()) {
    document.querySelectorAll('.manager-folders, #managerArchivePanel, [data-admin-view="overview"], [data-admin-view="rentals"], [data-admin-view="performance"], [data-admin-view="users"], [data-admin-view="attendance"], #adminView-attendance').forEach(el=>el.classList.add('hidden'));
    document.querySelector('.tabs [data-tab="files"]')?.classList.add('hidden');
    setupInternalManagerWorkspace();
  } else {
    document.querySelectorAll('.manager-folders').forEach(el=>el.classList.remove('hidden'));
    document.querySelector('.tabs [data-tab="files"]')?.classList.remove('hidden');
    ['#internalRegisterFile','#internalOpenFiles','#internalOpenClients','#internalOpenCooperation'].forEach(sel=>$(sel)?.classList.toggle('hidden',admin()));
  }
  if ($('#reportMonth')) $('#reportMonth').value = jalaliMonthToday();
  if ($('#adminPerformanceStart')) $('#adminPerformanceStart').value = isoToJalali(jalaliYearBounds().start);
  if ($('#adminPerformanceEnd')) $('#adminPerformanceEnd').value = jalaliToday();
  if ($('#attendanceRangeStart')) $('#attendanceRangeStart').value = isoToJalali(jalaliMonthBounds(jalaliMonthToday()).start);
  if ($('#attendanceRangeEnd')) $('#attendanceRangeEnd').value = jalaliToday();
  if ($('#depositDate')) $('#depositDate').value = jalaliToday();
  loadOfficeBankDetails();
  if($("#myPhone")) $("#myPhone").value=profile.phone||"";
  tab("dash");
  await loadNotifications();
  rentDueAlert();
  loadBoard();
  syncCoopFields();
  adminTools();
  if (!pollTimer) {
    pollTimer = setInterval(loadNotifications, 10000);
    sb.channel('my-notifications').on('postgres_changes',{event:'*',schema:'public',table:'notifications',filter:'user_id=eq.'+user.id},()=>loadNotifications()).subscribe();
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)loadNotifications();});
  }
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
  if (name === "users" && !admin()) return toast("پنل مدیریت اصلی فقط در اختیار مدیر اصلی است.");
  if (name === "files" && internalManager()) {
    tab("internalManager");
    $('#internalFileWorkspace')?.classList.remove('hidden');
    document.querySelectorAll('#internalManager .admin-view').forEach(x=>x.classList.add('hidden'));
    files();
    $('#internalFileWorkspace')?.scrollIntoView({behavior:'smooth',block:'start'});
    return;
  }
  if (name === "internalManager" && !(internalManager() || admin())) return toast("دسترسی ندارید.");
  if (name === "rentals" && !isSoleymani()) return toast("بایگانی اجاره فقط در اختیار سلیمانی است.");
  document.querySelectorAll("main section").forEach(s => s.classList.add("hidden"));
  document.querySelectorAll(".tabs button").forEach(b => b.classList.remove("active"));
  const target = $("#" + name);
  const btn = document.querySelector(`.tabs [data-tab="${name}"]`);
  if (target) target.classList.remove("hidden");
  if (btn) btn.classList.add("active");
  if (name === "dash") { loadOfficeBankDetails(); dashboard(); }
  if (name === "clients") clients();
  if (name === "files") files();
  if (name === "requests") requests();
  if (name === "reports") reports();
  if (name === "users") { if(admin()){ users(); adminView("overview"); } else { adminView("properties"); } }
  if (name === "internalManager") loadAttendanceBoard();
}
document.querySelector("nav").onclick = e => {
  const b = e.target.closest("[data-tab]");
  if (b) tab(b.dataset.tab);
};
document.addEventListener("click", e => {
  const shortcut = e.target.closest("[data-shortcut-tab]");
  if (shortcut) tab(shortcut.dataset.shortcutTab);
});

// ============================================
// داشبورد
// ============================================
async function dashboard() {
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  let q = sb.from("activity_events").select("event_type").gte("created_at", since);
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
const OFFICE_CATEGORIES=['خرید','اجاره','تجاری / اداری','زمین و مستغلات'];
function officeCategory(value,propertyCategory=''){const v=String(value||'');if(propertyCategory==='زمین'||propertyCategory==='کلنگی')return 'زمین و مستغلات';if(v==='خرید و فروش'||v==='پیش‌فروش')return 'خرید';if(v==='رهن و اجاره')return 'اجاره';if(v==='اداری تجاری')return 'تجاری / اداری';if(v==='زمین'||v==='مستغلات')return 'زمین و مستغلات';return v;}
let clientFolder=''; let fileFolder='';
function renderCategoryFolders(hostId,active,kind){
  const host=document.getElementById(hostId);if(!host)return;
  host.classList.add('manager-folders','category-folder-strip');
  const items=[
    {name:'همه',value:'',icon:'▦',skin:'folder-phone'},
    {name:'خرید',value:'خرید',icon:'▣',skin:'folder-apartment'},
    {name:'اجاره',value:'اجاره',icon:'⌂',skin:'folder-rent'},
    {name:'تجاری / اداری',value:'تجاری / اداری',icon:'▥',skin:'folder-office'},
    {name:'زمین و مستغلات',value:'زمین و مستغلات',icon:'▤',skin:'folder-land'}
  ];
  host.innerHTML=items.map(x=>`<button type="button" data-category-folder="${esc(x.value)}" class="category-folder folder-3d ${x.skin} ${((!active&&!x.value)||active===x.value)?'active':''}"><span>${x.icon}</span><b>${esc(x.name)}</b></button>`).join('');
}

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
    .select("*,consultant:profiles!clients_consultant_id_fkey(full_name,phone)")
    .order("created_at", { ascending: false });
  const { data, error } = await q;
  if (error) return bad(faErr(error));
  allClients = data || [];
  renderClients();
}

function renderClients() {
  const qs = ($("#clientSearch")?.value || "").trim().toLowerCase();
  const deal = clientFolder || $("#clientDealFilter")?.value || "";
  const status = $("#clientStatusFilter")?.value || "";

  const filtered = allClients.filter(c =>
    (!qs || (c.customer_name || "").toLowerCase().includes(qs) || (c.phone || "").includes(qs)) &&
    (!deal || officeCategory(c.deal_group) === deal) &&
    (!status || c.status === status)
  );

  renderCategoryFolders("clientCategoryFolders",clientFolder,"client");
  $("#clientList").innerHTML = filtered.map(c => {
    const stage = stages[c.current_stage || "contact"];
    const badge = c.status === "won" ? `<span class="badge won">قرارداد بسته شد</span>`
      : c.status === "lost" ? `<span class="badge off">ریزش</span>`
      : `<span class="badge">در جریان</span>`;
    const can = (admin() || c.consultant_id === user.id) && c.status === "active" && nextStage[c.current_stage || "contact"];
    return `
      <article>
        <b>${esc(c.customer_name)}</b>${badge}<span class="badge">${stage}</span>
        <div class="muted" style="margin-top:6px">
          ${c.phone ? `${tel(c.phone)} · ` : ""}${esc(c.deal_group || "—")} · مشاور: ${c.consultant?.phone?tel(c.consultant.phone,displayName(c.consultant.full_name)):esc(displayName(c.consultant?.full_name)||'—')}
        </div>
        <div class="muted">${esc(c.requirement || "")}${c.budget ? " · " + esc(formatNumericDisplay(c.budget)) : ""}</div>
        <div class="row-actions">
          ${can ? `<button data-advance="${c.id}" data-stage="${c.current_stage || "contact"}">ثبت نتیجه ${stage}</button>` : ""}
          ${(admin() || c.consultant_id === user.id) ? `<button data-client-edit="${c.id}" class="ok">ویرایش اطلاعات</button>` : ""}
          ${(admin() || c.consultant_id === user.id) ? `<button data-client-delete="${c.id}" class="danger">حذف مشتری</button>` : ""}
          ${admin() && c.status !== "won" ? `<button data-reassign="${c.id}" class="ok">ارجاع</button>` : ""}
          ${admin() && c.status === "lost" ? `<button data-reactivate="${c.id}" class="ok">فعال‌سازی مجدد</button>` : ""}
          ${(admin() || c.consultant_id === user.id) ? `<button data-history="${c.id}">تاریخچه</button>` : ""}
        </div>
      </article>`;
  }).join("") || `<p class="muted">موردی نیست.</p>`;
}

document.addEventListener("input", e => { if (e.target.id === "clientSearch") renderClients(); });
document.addEventListener("click",e=>{const b=e.target.closest("[data-category-folder]");if(!b)return;const host=b.closest("[data-category-kind]");if(!host)return;const kind=host.dataset.categoryKind;if(kind==="clients"){clientFolder=b.dataset.categoryFolder;const f=document.getElementById('clientDealFilter');if(f)f.value=clientFolder;renderClients();}else if(kind==="files"){fileFolder=b.dataset.categoryFolder;const f=document.getElementById('fileDealFilter');if(f)f.value=fileFolder;applyFileFilters();}});
document.addEventListener("change", e => {
  if (["clientDealFilter", "clientStatusFilter"].includes(e.target.id)) renderClients();
});

$("#clientList").addEventListener("click", e => {
  const edit = e.target.closest('[data-client-edit]');
  if (edit) return openClientEdit(edit.dataset.clientEdit);
  const del = e.target.closest('[data-client-delete]');
  if (del) return deleteClient(del.dataset.clientDelete);
  const adv = e.target.closest("[data-advance]");
  if (adv) return openResultModal(adv.dataset.advance, adv.dataset.stage);
  const re = e.target.closest("[data-reassign]");
  if (re) return openAssign(re.dataset.reassign);
  const ra = e.target.closest("[data-reactivate]");
  if (ra) return handleReactivate(ra.dataset.reactivate);
  const hi = e.target.closest("[data-history]");
  if (hi) return showHistory(hi.dataset.history);
});


function openClientEdit(id){const x=allClients.find(z=>z.id===id);if(!x)return;const f=$('#clientEditForm');for(const k of ['id','customer_name','phone','source','deal_group','requirement','budget','notes'])if(f.elements[k])f.elements[k].value=f.elements[k].matches('[data-group-number]')?formatSlashNumber(x[k]??''):x[k]??'';$('#clientEditModal').classList.remove('hidden');}
$('#clientEditCancel')?.addEventListener('click',()=>$('#clientEditModal').classList.add('hidden'));
$('#clientEditForm')?.addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget,id=f.elements.id.value,x=allClients.find(z=>z.id===id);if(!x||(!admin()&&x.consultant_id!==user.id))return bad('اجازه ویرایش این مشتری را ندارید.');const patch={customer_name:v(f,'customer_name'),phone:v(f,'phone')||null,source:v(f,'source')||null,deal_group:v(f,'deal_group'),requirement:v(f,'requirement')||null,budget:v(f,'budget')||null,notes:v(f,'notes')||null};const {error}=await sb.from('clients').update(patch).eq('id',id);if(error)return bad(faErr(error));$('#clientEditModal').classList.add('hidden');ok('اطلاعات مشتری ویرایش شد.');await clients();if(canManageFiles())await loadAdminClients();});
async function deleteClient(id){const x=allClients.find(z=>z.id===id);if(!x||(!admin()&&x.consultant_id!==user.id))return bad('اجازه حذف این مشتری را ندارید.');if(!confirm('مشتری حذف شود؟ تاریخچه فعالیت‌های مرتبط نیز به‌دلیل وابستگی دیتابیس حذف خواهد شد.'))return;const {error}=await sb.from('clients').delete().eq('id',id);if(error)return bad(faErr(error));ok('مشتری حذف شد.');await clients();}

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
      <small class="muted">${formatTimestampJalali(ev.created_at)}</small>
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
// بانک فایل‌های مشاوران؛ ثبت فایل جدید فقط به‌صورت مشترک است.
// ============================================
let allFiles = [], fileFiltered = [], adminPropertyRows = [];
const PHOTO_BUCKET = 'property-photos';
async function uploadPhotos(source, propertyId, fileList) {
  const files = Array.from(fileList || []);
  if (files.length > 4) throw new Error('حداکثر چهار عکس برای هر فایل مجاز است.');
  for (const file of files) {
    if (!file.type.startsWith('image/')) throw new Error('فقط فایل تصویری قابل قبول است.');
    if (file.size > 8 * 1024 * 1024) throw new Error('حجم هر عکس باید کمتر از ۸ مگابایت باشد.');
  }
  for (let i=0; i<files.length; i++) {
    const file=files[i];
    const ext=(file.name.split('.').pop() || 'jpg').replace(/[^a-z0-9]/gi,'').toLowerCase() || 'jpg';
    const path = `${source}/${user.id}/${propertyId}/${Date.now()}-${i}.${ext}`;
    const up=await sb.storage.from(PHOTO_BUCKET).upload(path,file,{upsert:false,contentType:file.type});
    if(up.error) throw up.error;
    const ins=await sb.from('property_photos').insert({
      property_id: source==='agent' ? propertyId : null,
      manager_property_id: source==='manager' ? propertyId : null,
      source, uploaded_by:user.id, storage_path:path, photo_order:i+1
    });
    if(ins.error) throw ins.error;
  }
}
async function signedPhoto(path) {
  const {data,error}=await sb.storage.from(PHOTO_BUCKET).createSignedUrl(path, 3600);
  return error ? '' : data.signedUrl;
}
async function photoMarkup(source, id) {
  const key=source==='agent'?'property_id':'manager_property_id';
  const {data,error}=await sb.from('property_photos').select('id,storage_path,photo_order').eq(key,id).order('photo_order');
  if(error || !data?.length) return '';
  const urls=await Promise.all(data.map(x=>signedPhoto(x.storage_path)));
  return `<div class="property-photos">${data.map((row,i)=>{const u=urls[i];return u?`<div class="admin-photo-item"><a href="${u}" target="_blank" rel="noopener"><img src="${u}" alt="تصویر فایل ${i+1}" loading="lazy"></a>${admin()?`<button type="button" class="danger" data-admin-photo-delete="${esc(row.id)}" data-photo-path="${esc(row.storage_path)}">حذف عکس</button>`:''}</div>`:''}).join('')}</div>`;
}
$('#fileForm').onsubmit = async e => {
  e.preventDefault(); const form=e.currentTarget;
  const photos=form.elements.photos.files;
  if(photos.length>4) return bad('حداکثر چهار عکس انتخاب کنید.');
  const {data,error}=await sb.from('properties').insert({
    owner_consultant_id:user.id, title:(v(form,'category')+' · '+v(form,'area')), deal_group:v(form,'deal_group'),
    category:v(form,'category'), customer_name:v(form,'customer_name'), area:v(form,'area'), area_m2:parseLocalNumber(v(form,'area_m2'))||null,
    price_text:v(form,'price_text'), deposit_amount:parseLocalNumber(v(form,'deposit_amount'))||0, monthly_rent:parseLocalNumber(v(form,'monthly_rent'))||0, owner_phone:v(form,'owner_phone').trim()||null, bedrooms:parseLocalNumber(v(form,'bedrooms'))||null, floor:v(form,'floor'),
    visibility:'personal', description:v(form,'description')
  }).select('id').single();
  if(error) return bad(faErr(error));
  try { await uploadPhotos('agent',data.id,photos); }
  catch(err) { bad('فایل ثبت شد، اما بارگذاری عکس کامل نشد: '+faErr(err)); }
  form.reset(); await files(); if(internalManager()) await loadAdminProperties(); ok('فایل دفتر ثبت شد.');
};
async function fetchAllPropertyRows(){let rows=[],from=0;while(true){const {data,error}=await sb.from('properties').select('*,owner:profiles!properties_owner_consultant_id_fkey(full_name,phone,role)').order('created_at',{ascending:false}).range(from,from+999);if(error)throw error;rows=rows.concat(data||[]);if(!data||data.length<1000)break;from+=1000;}return rows;}
async function files() {
  let data;try{data=await fetchAllPropertyRows();}catch(error){return bad(faErr(error));}
  allFiles=(data||[]).filter(f=>f.visibility==='shared' || f.assigned_consultant_id===user.id || f.owner_consultant_id===user.id || canManageFiles());
  applyFileFilters();
}
function applyFileFilters() {
  const qs=($('#fileSearch')?.value||'').trim().toLowerCase(), cat=$('#fileCategoryFilter')?.value||'', deal=fileFolder||$('#fileDealFilter')?.value||'';
  renderCategoryFolders('fileCategoryFolders',fileFolder,'files');
  fileFiltered=allFiles.filter(f=>(!qs||[f.title,f.customer_name,f.area,f.price_text,f.description].some(x=>(x||'').toLowerCase().includes(qs)))&&(!cat||f.category===cat)&&(!deal||officeCategory(f.deal_group,f.category)===deal));
  renderFiles();
}
async function renderFiles() {
  const host=$('#fileList');
  if(!fileFiltered.length){host.innerHTML='<p class="muted">فایلی برای نمایش وجود ندارد.</p>';return;}
  const html=await Promise.all(fileFiltered.map(async f=>`<article class="agent-file-card${f.owner?.role==='internal_manager'?' by-internal-manager':''}" data-file-card="${esc(f.id)}" tabindex="0" role="button" aria-expanded="false">
    <div class="agent-file-card-head"><b>${esc(f.title||((f.category||'ملک')+' · '+(f.area||'')))}</b><span class="badge">${esc(f.deal_group||'')}</span></div>
    <div>👤 ${esc(f.customer_name||'نام مشتری ثبت نشده')}</div>
    <div class="muted">📍 ${esc(f.area||'—')}${f.area_m2?' · '+esc(formatSlashNumber(f.area_m2))+' متر':''}</div>
    ${f.deal_group==='رهن و اجاره'?'':`<div class="muted">${f.price_text?esc(formatNumericDisplay(f.price_text)):'قیمت ثبت نشده'}</div>`}
    ${f.deal_group==='رهن و اجاره'?`<small class="rent-values">رهن: ${esc(formatSlashNumber(f.deposit_amount||0))} تومان · اجاره ماهانه: ${esc(formatSlashNumber(f.monthly_rent||0))} تومان</small>`:''}
    ${pricePerMeterDisplay(f.price_text,f.area_m2)?`<small class="price-per-meter">${esc(pricePerMeterDisplay(f.price_text,f.area_m2))}</small>`:''}
    <div class="agent-file-full-details hidden">
      <div class="muted">دسته‌بندی: ${esc(f.category||'—')} · خواب: ${esc(f.bedrooms??'—')} · طبقه: ${esc(f.floor||'—')}</div>${f.deal_group==='رهن و اجاره'?`<div class="muted">مبلغ رهن: ${esc(formatSlashNumber(f.deposit_amount||0))} تومان · اجاره ماهانه: ${esc(formatSlashNumber(f.monthly_rent||0))} تومان</div>`:''}
      <div class="muted">ثبت‌کننده: ${f.owner?.phone?tel(f.owner.phone,displayName(f.owner.full_name)):esc(displayName(f.owner?.full_name)||'—')}</div>
      ${f.owner_phone?`<div class="muted">تلفن مالک: ${tel(f.owner_phone)}</div>`:''}
      ${f.description?`<p class="file-description">${esc(f.description)}</p>`:''}
      ${await photoMarkup('agent',f.id)}
      ${(admin()||f.owner_consultant_id===user.id)?`<div class="row-actions"><button type="button" data-file-edit="${f.id}" class="ok">ویرایش</button><button type="button" data-file-del="${f.id}" class="danger">حذف</button></div>`:''}
    </div><small class="file-open-hint">برای مشاهده جزئیات لمس کنید</small></article>`));
  host.innerHTML=html.join('');
}
document.addEventListener('input',e=>{if(e.target.id==='fileSearch')applyFileFilters();});
document.addEventListener('change',e=>{if(['fileCategoryFilter','fileDealFilter'].includes(e.target.id))applyFileFilters();});
$('#fileSearchClear').onclick=()=>{$('#fileSearch').value='';$('#fileCategoryFilter').value='';$('#fileDealFilter').value='';applyFileFilters();};
const editModal=$('#propertyEditModal'), editForm=$('#propertyEditForm');
function openPropertyEdit(id){ const f=allFiles.find(x=>x.id===id); if(!f)return; if(!admin()&&f.owner_consultant_id!==user.id)return bad('فقط ثبت‌کننده فایل یا مدیر اصلی می‌تواند ویرایش کند.'); for(const k of ['id','customer_name','title','deal_group','category','area','area_m2','price_text','deposit_amount','monthly_rent','owner_phone','bedrooms','floor','description']) if(editForm.elements[k]) editForm.elements[k].value=editForm.elements[k].matches('[data-group-number]')?formatSlashNumber(f[k]??''):f[k]??''; syncPropertyRentFields(editForm); editModal.classList.remove('hidden'); }
$('#propertyEditCancel').onclick=()=>editModal.classList.add('hidden');
editForm.onsubmit=async e=>{e.preventDefault();const id=editForm.elements.id.value;const f=allFiles.find(x=>x.id===id);if(!f||(!admin()&&f.owner_consultant_id!==user.id))return bad('اجازه ویرایش این فایل را ندارید.');const patch={customer_name:v(editForm,'customer_name'),title:(v(editForm,'category')+' · '+v(editForm,'area')),deal_group:v(editForm,'deal_group'),category:v(editForm,'category'),area:v(editForm,'area'),area_m2:parseLocalNumber(v(editForm,'area_m2'))||null,price_text:v(editForm,'price_text'),deposit_amount:parseLocalNumber(v(editForm,'deposit_amount'))||0,monthly_rent:parseLocalNumber(v(editForm,'monthly_rent'))||0,owner_phone:v(editForm,'owner_phone').trim()||null,bedrooms:parseLocalNumber(v(editForm,'bedrooms'))||null,floor:v(editForm,'floor'),description:v(editForm,'description')};const {error}=await sb.from('properties').update(patch).eq('id',id);if(error)return bad(faErr(error));editModal.classList.add('hidden');ok('تغییرات فایل ذخیره شد.');await files();if(canManageFiles())await loadAdminProperties();};
$('#fileList').addEventListener('click',async e=>{const edit=e.target.closest('[data-file-edit]');if(edit){e.stopPropagation();openPropertyEdit(edit.dataset.fileEdit);return;}const btn=e.target.closest('[data-file-del]');if(btn){e.stopPropagation();const target=allFiles.find(x=>x.id===btn.dataset.fileDel);if(!target||(!admin()&&target.owner_consultant_id!==user.id))return bad('فقط مدیر اصلی یا ثبت‌کننده فایل اجازه حذف دارد.');if(!confirm('این فایل حذف شود؟'))return;const {error}=await sb.from('properties').delete().eq('id',btn.dataset.fileDel);if(error)return bad(faErr(error));ok('فایل حذف شد.');await files();return;}const card=e.target.closest('[data-file-card]');if(card&&!e.target.closest('a,input,select,button')){const detail=card.querySelector('.agent-file-full-details');if(detail){detail.classList.toggle('hidden');card.setAttribute('aria-expanded',String(!detail.classList.contains('hidden')));}}});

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
    area_m2: parseLocalNumber(v(form, "area_m2"))||null, budget: v(form, "deal_group")==="رهن و اجاره" ? "رهن: "+(formatSlashNumber(v(form,"coop_deposit"))||"۰")+" · اجاره: "+(formatSlashNumber(v(form,"coop_rent"))||"۰") : v(form, "budget"), details: v(form, "details")
  });
  if (error) return bad(faErr(error));
  form.reset();
  await requests();
  ok("درخواست همکاری ارسال شد.");
};

async function requests() {
  const { data, error } = await sb.from("cooperation_requests")
    .select("*,requester:profiles!cooperation_requests_requester_id_fkey(full_name,phone)")
    .order("created_at", { ascending: false });
  if (error) return bad(faErr(error));
  allRequests = data || [];

  const { data: resp, error: e2 } = await sb.from("cooperation_responses")
    .select("*,responder:profiles!cooperation_responses_consultant_id_fkey(full_name,phone)");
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
      <article data-request-card="${esc(r.id)}">
        <b>${esc(r.deal_group || "")} · ${esc(r.area)}</b>
        <span class="badge">${resp.length} پاسخ</span>
        <div class="muted" style="margin-top:6px">نام مشتری: ${esc(r.customer_ref || "—")}</div>
        <div class="muted">${esc(r.area_m2 || "—")} متر · ${esc(formatNumericDisplay(r.budget))}${r.details ? " · " + esc(r.details) : ""}</div>
        <small class="muted">درخواست‌کننده: ${esc(displayName(r.requester?.full_name) || "—")} ${r.requester?.phone?"· "+tel(r.requester.phone):""} · ${formatTimestampJalali(r.created_at)}</small>
        <div class="row-actions">
          ${resp.length ? `<button data-show-resp="${r.id}">مشاهده پاسخ‌ها (${resp.length})</button>` : ""}
          ${!mine && !already ? `<button data-i-have="${r.id}" class="ok">من فایل دارم</button>` : ""}
          ${mine || admin() ? `<button data-req-edit="${r.id}" class="ok">ویرایش</button><button data-req-del="${r.id}" class="danger">حذف</button>` : ""}
        </div>
      </article>`;
  }).join("") || `<p class="muted">درخواستی نیست.</p>`;
}

$("#requestList").onclick = async e => {
  const editReq=e.target.closest('[data-req-edit]');if(editReq){openRequestEdit(editReq.dataset.reqEdit);return;}
  const have = e.target.closest("[data-i-have]");
  if (have) {
    const rid = have.dataset.iHave;
    const ins = await sb.from("cooperation_responses").insert({
      request_id: rid, consultant_id: user.id, message: "برای این درخواست فایل دارم."
    });
    if (ins.error) return bad(faErr(ins.error));

    const req = allRequests.find(r => r.id === rid);
    if (req) {
      // پس از پاسخ مشاور، اعلان همان درخواست از صندوق اعلان‌های پاسخ‌دهنده پاک می‌شود.
      const {error: notificationDeleteError}=await sb.from('notifications').delete().eq('request_id', rid).eq('user_id', user.id);
      if(notificationDeleteError)console.warn('پاک‌کردن اعلان درخواست:',notificationDeleteError.message);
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
        <b>${esc(displayName(r.responder?.full_name || "مشاور"))}</b> ${r.responder?.phone ? "· " + tel(r.responder.phone) : ""}
        ${r.message ? `<div class="muted">${esc(r.message)}</div>` : ""}
        <small class="muted">${formatTimestampJalali(r.created_at)}</small>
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


function openRequestEdit(id){const x=allRequests.find(z=>z.id===id);if(!x)return;const f=$('#requestEditForm');for(const k of ['id','customer_ref','deal_group','area','area_m2','budget','details'])if(f.elements[k])f.elements[k].value=f.elements[k].matches('[data-group-number]')?formatSlashNumber(x[k]??''):x[k]??'';$('#requestEditModal').classList.remove('hidden');}
$('#requestEditCancel')?.addEventListener('click',()=>$('#requestEditModal').classList.add('hidden'));
$('#requestEditForm')?.addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget,id=f.elements.id.value,x=allRequests.find(z=>z.id===id);if(!x||(!(x.requester_id===user.id)&&!admin()))return bad('اجازه ویرایش این درخواست را ندارید.');const patch={customer_ref:v(f,'customer_ref'),deal_group:v(f,'deal_group'),area:v(f,'area'),area_m2:parseLocalNumber(v(f,'area_m2'))||null,budget:v(f,'budget'),details:v(f,'details')||null};const {error}=await sb.from('cooperation_requests').update(patch).eq('id',id);if(error)return bad(faErr(error));$('#requestEditModal').classList.add('hidden');ok('درخواست همکاری ویرایش شد.');await requests();});

// ============================================
// گزارش عملکرد + CSV
// ============================================
let reportRows = [];
function monthLabel(value){return `ماه شمسی ${value}`;}
async function reports() {
  const month=$('#reportMonth')?.value||jalaliMonthToday();
  let range;try{range=jalaliMonthBounds(month);}catch(err){return bad(err.message);}
  const {data,error}=await sb.rpc('get_public_consultant_performance_range',{p_start_date:range.start,p_end_date:range.end});
  if(error)return bad(faErr(error));
  reportRows=(data||[]).map(x=>({id:x.consultant_id,name:x.consultant_name,contact:Number(x.contact_count||0),visit:Number(x.visit_count||0),meeting:Number(x.meeting_count||0),contract:Number(x.contract_count||0),score:Number(x.score||0),rank:Number(x.rank_no||0)})).sort((a,b)=>a.rank-b.rank||b.score-a.score);
  const pct=(n,d)=>d?Math.round(100*n/d):0,maxScore=Math.max(1,...reportRows.map(x=>x.score)),medals=['🥇','🥈','🥉'];
  $('#reportList').innerHTML=reportRows.map((m,i)=>`<article class="performance-card"><div class="performance-head"><b>${medals[i]||`رتبه ${i+1}`} · ${esc(m.name)}</b><strong>${m.score.toFixed(1)} امتیاز</strong></div><div class="performance-track"><span class="performance-fill rank-${Math.min(i+1,5)}" style="width:${Math.max(3,Math.min(100,m.score/maxScore*100))}%"></span></div><div class="performance-metrics"><span>بازدید <b>${m.visit}</b></span><span>نشست <b>${m.meeting}</b></span><span>قرارداد <b>${m.contract}</b></span></div><small class="muted">تبدیل تماس به بازدید ${pct(m.visit,m.contact)}٪ · بازدید به نشست ${pct(m.meeting,m.visit)}٪ · نشست به قرارداد ${pct(m.contract,m.meeting)}٪</small></article>`).join('')||'<p class="muted">برای این ماه هنوز عملکردی ثبت نشده است.</p>';
  $('#reportMonthLabel').textContent=monthLabel(range.label);
  await loadPublicHonors();
}
async function loadPublicHonors(){
 const m=jalaliMonthBounds(jalaliMonthToday()),y=jalaliYearBounds();
 const {data,error}=await sb.rpc('get_consultant_honors_range',{p_month_start:m.start,p_month_end:m.end,p_year_start:y.start,p_year_end:y.end});
 if(error){$('#honorMonthly').innerHTML='<p class="muted">خطا در دریافت رتبه‌های تالار افتخار: '+esc(faErr(error))+'</p>';return;}
 const rows=data||[],medal=['🥇','🥈','🥉'],month=rows.filter(x=>x.monthly_rank&&Number(x.monthly_rank)<=3).sort((a,b)=>a.monthly_rank-b.monthly_rank),year=rows.filter(x=>Number(x.yearly_rank)===1);
 $('#honorMonthly').innerHTML=month.map((x,i)=>`<article class="podium-place podium-${i+1}"><div class="podium-medal">${medal[i]}</div><b>${esc(x.consultant_name)}</b><small>رتبه ${i+1} ماه جاری</small><div class="podium-step"><strong>${i+1}</strong></div></article>`).join('')||'<p class="muted">هنوز واریزی تأییدشده‌ای برای ماه جاری ثبت نشده است.</p>';
 $('#honorYearly').innerHTML=year.map(x=>`<article class="year-champion"><div class="champion-cup">🏆</div><div><small>قهرمان سال</small><b>${esc(x.consultant_name)}</b><span>بر اساس مجموع واریزی‌های تأییدشده</span></div></article>`).join('')||'<p class="muted">قهرمان سال پس از ثبت و تأیید واریزی مشخص می‌شود.</p>';
}
$('#reportMonth')?.addEventListener('change',reports);
$('#exportCsv').onclick = () => {
  if (!reportRows.length) return toast('داده‌ای برای خروجی نیست.');
  const pct=(n,d)=>d?Math.round(100*n/d):0;
  const head=['رتبه','مشاور','امتیاز','تماس/مراجعه','بازدید','نشست','قرارداد','تبدیل تماس به بازدید %','تبدیل بازدید به نشست %','تبدیل نشست به قرارداد %'];
  const lines=[head.join(',')];
  reportRows.forEach((m,i)=>lines.push([i+1,`"${m.name}"`,m.score.toFixed(1),m.contact,m.visit,m.meeting,m.contract,pct(m.visit,m.contact),pct(m.meeting,m.visit),pct(m.contract,m.meeting)].join(',')));
  const blob=new Blob(['\uFEFF'+lines.join('\n')],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='رتبه-بندی-ماهانه-مشاوران.csv'; a.click(); URL.revokeObjectURL(a.href);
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
    .select("id,full_name,phone,role,is_active,created_at").order("full_name");
  if (error) return bad(faErr(error));
  allUsers = data || [];
  renderUsers();
}

function renderUsers() {
  const qs = ($("#userSearch")?.value || "").trim().toLowerCase();
  const roleFilter = $("#roleFilter")?.value || "";
  const statusFilter = $("#userStatusFilter")?.value || "active";
  const filtered = allUsers.filter(u =>
    (!qs || (u.full_name || "").toLowerCase().includes(qs) || (u.phone||"").includes(qs)) &&
    (!roleFilter || u.role === roleFilter) &&
    (statusFilter === "all" || (statusFilter === "active" ? !!u.is_active : !u.is_active))
  );

  $("#userList").innerHTML = filtered.map(u => `
    <article>
      <b>${u.phone ? tel(u.phone, displayName(u.full_name)) : esc(displayName(u.full_name))}</b>
      <div>${u.phone?tel(u.phone):'<span class="muted">شماره تماس ثبت نشده</span>'}</div>
      <span class="badge ${u.role === "admin" ? "admin" : ""}">${u.role === "admin" ? "مدیر اصلی" : u.role === "internal_manager" ? "مدیر داخلی" : "مشاور"}</span>
      <span class="badge ${u.is_active ? "won" : "off"}">${u.is_active ? "فعال" : "غیرفعال"}</span>
      <div class="row-actions">
        ${admin() ? `<button data-action="edit" data-id="${u.id}" class="ok">ویرایش نام و اطلاعات</button>` : ""}
        ${admin() && u.id !== user.id && u.role !== "admin" ? `<button data-action="toggle-active" data-id="${u.id}" data-active="${u.is_active ? '1' : '0'}" class="${u.is_active ? 'danger' : 'ok'}">${u.is_active ? 'قطع دسترسی فوری' : 'فعال‌سازی حساب'}</button><button data-action="delete" data-id="${u.id}" class="danger">حذف حساب</button>` : ""}
        ${isSoleymani() && u.id !== user.id && u.role === "agent" && !u.is_active ? `<button data-action="activate" data-id="${u.id}" class="ok">فعال‌سازی</button>` : ""}
        ${isSoleymani() && u.id !== user.id && u.role === "agent" && u.is_active ? `<button data-action="deactivate" data-id="${u.id}" class="danger">غیرفعال‌سازی</button>` : ""}
        ${admin() && u.id !== user.id && u.role === "agent" ? `<button data-action="role" data-id="${u.id}" data-role="internal_manager">تبدیل به مدیر داخلی</button>` : ""}
        ${admin() && u.id !== user.id && u.role === "internal_manager" ? `<button data-action="role" data-id="${u.id}" data-role="agent">بازگرداندن به مشاور</button>` : ""}
        ${user.id === MOJTABA_ID && u.id === MOJTABA_ID && u.role === "admin" ? `<button data-action="role" data-id="${u.id}" data-role="agent" class="handover-action">تبدیل من به مشاور پس از تحویل</button>` : ""}
        ${user.id === MOJTABA_ID && u.id === SULEYMANI_ID && u.role !== "admin" ? `<button data-action="role" data-id="${u.id}" data-role="admin" class="handover-action">تعیین سلیمانی به‌عنوان مدیر نهایی</button>` : ""}
      </div>
    </article>`).join("") || `<p class="muted">کاربری یافت نشد.</p>`;
}

async function users() {
  if (!admin()) return toast("دسترسی ندارید.");
  await adminStats();
  await loadUsers();
}

document.addEventListener("input", e => { if (e.target.id === "userSearch") renderUsers(); });
document.addEventListener("change", e => { if (e.target.id === "roleFilter" || e.target.id === "userStatusFilter") renderUsers(); });
$("#refreshUsers").onclick = () => users();

$("#userList").onclick = async e => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const { action, id } = btn.dataset;
  if(action==='edit'){const x=allUsers.find(z=>z.id===id);if(!x)return;const f=$('#userEditForm');f.elements.id.value=x.id;f.elements.full_name.value=x.full_name||'';f.elements.phone.value=x.phone||'';$('#userEditModal').classList.remove('hidden');return;}
  if(action==='toggle-active'){
    if(!admin()||id===user.id)return bad('این عملیات فقط برای مدیر اصلی و حساب مشاوران دیگر مجاز است.');
    const active=btn.dataset.active!=='1';
    const prompt=active?'دسترسی این حساب دوباره فعال شود؟':'دسترسی این مشاور فوراً قطع شود؟ سوابق او باقی می‌ماند.';
    if(!confirm(prompt))return;
    const {data:{session}}=await sb.auth.getSession();
    if(!session?.access_token)return bad('نشست مدیر معتبر نیست؛ دوباره وارد شوید.');
    const {data,error}=await sb.functions.invoke('admin-create-user',{body:{action:active?'activate':'deactivate',user_id:id},headers:{Authorization:`Bearer ${session.access_token}`}});
    if(error)return bad('تغییر دسترسی انجام نشد: '+await functionErrorText(error));
    ok(active?'حساب مشاور فعال شد.':'دسترسی مشاور قطع شد؛ سوابق حفظ شدند.');
    await loadUsers();return;
  }
  if(action==='delete'){if(!admin()||id===user.id)return bad('این حساب قابل حذف نیست.');if(!confirm('حساب حذف شود؟ اگر سابقه کاری داشته باشد، فقط دسترسی آن قطع می‌شود و تمام سوابق حفظ می‌شوند. هیچ رمز عبوری از مشاور لازم نیست.'))return;const {data:{session}}=await sb.auth.getSession();if(!session?.access_token)return bad('نشست مدیر معتبر نیست؛ دوباره وارد شوید.');const {data,error}=await sb.functions.invoke('admin-create-user',{body:{action:'delete',user_id:id},headers:{Authorization:`Bearer ${session.access_token}`}});if(error)return bad('عملیات انجام نشد: '+await functionErrorText(error));ok(data?.mode==='deactivated'?'این مشاور سابقه دارد؛ دسترسی او قطع شد و سوابق حفظ شدند.':'حساب بدون سابقه کاملاً حذف شد.');await loadUsers();return;}

  if (action === "activate" || action === "deactivate") {
    if (!isSoleymani()) return bad('تغییر وضعیت مشاوران فقط در اختیار سلیمانی است.');
    const active = action === "activate";
    const { error } = await sb.rpc('admin_set_consultant_active', { p_user_id:id, p_is_active:active });
    if (error) return bad(faErr(error));
    ok(active ? "مشاور فعال شد." : "مشاور غیرفعال شد.");
    await loadUsers();
  }

  if (action === "role") {
    const newRole = btn.dataset.role;
    const allowed = admin() && id !== user.id && ['agent','internal_manager'].includes(newRole) || (user.id === MOJTABA_ID && id === SULEYMANI_ID && newRole === 'admin') || (user.id === MOJTABA_ID && id === MOJTABA_ID && newRole === 'agent');
    if (!allowed) return bad('این تغییر نقش برای حساب شما مجاز نیست.');
    const prompt = id === SULEYMANI_ID
      ? 'سلیمانی مدیر نهایی سامانه شود؟ حساب او فعال و نقش او مدیر خواهد شد.'
      : 'پس از اطمینان از تحویل کامل، نقش شما به مشاور تغییر کند؟ دسترسی مدیریت شما قطع می‌شود.';
    if (!confirm(prompt)) return;
    const { error } = await sb.rpc('admin_set_user_role', { p_user_id:id, p_new_role:newRole });
    if (error) return bad(faErr(error));
    ok(id === SULEYMANI_ID ? 'سلیمانی به‌عنوان مدیر نهایی فعال شد.' : 'نقش شما به مشاور تغییر کرد.');
    if (id === user.id && newRole === 'agent') {
      profile.role = 'agent';
      $('#who').textContent = `${displayName(profile.full_name)} · مشاور`;
      $('#adminTab').classList.add('hidden');
      document.querySelectorAll('[data-admin-view]').forEach(b => b.classList.add('hidden'));
      tab('dash');
    }
    await loadUsers();
  }

};


// ---------- زیر‌بخش‌های مدیریت (فقط مدیر) ----------
function adminView(name) {
  if (!canManageFiles()) return;
  if (internalManager() && !['properties','cooperation','clients'].includes(name)) return toast('این بخش فقط برای مدیر اصلی است.');
  if (name === 'rentals' && !isSoleymani()) return toast('بایگانی اجاره فقط در اختیار سلیمانی است.');
  document.querySelectorAll('.admin-view').forEach(x => x.classList.add('hidden'));
  document.querySelectorAll('[data-admin-view]').forEach(x => x.classList.toggle('active', x.dataset.adminView === name));
  const panel = $('#adminView-' + name); if (panel) { panel.classList.remove('hidden'); setTimeout(()=>panel.scrollIntoView({behavior:'smooth',block:'start'}),50); }
  if (name === 'properties') loadAdminProperties();
  if (name === 'clients') loadAdminClients();
  if (name === 'attendance') loadAttendanceBoard();
  if (name === 'cooperation') loadAdminCooperation();
  if (name === 'performance') { runAdminPerformance(); loadDeposits(); loadDepositConsultants(); }
  if (name === 'rentals' && isSoleymani()) rentals();
  if (name === 'users') loadUsers();
}
document.addEventListener('click', e => { const b=e.target.closest('[data-admin-view]'); if(b) adminView(b.dataset.adminView); });
async function loadAdminProperties() {
  if (!canManageFiles()) return;
  let agents;try{agents=await fetchAllPropertyRows();}catch(error){return bad(faErr(error));}
  const ar=await sb.from('profiles').select('id,full_name').eq('is_active',true).in('role',['agent','internal_manager']).order('full_name'); window.__agentOptions=ar.data||[];
  adminPropertyRows=agents||[];
  adminPropertyRows.forEach(x=>{if(!allFiles.some(f=>f.id===x.id))allFiles.push(x);});
  $('#adminPropertyList').innerHTML=await Promise.all((agents||[]).map(async x=>`<article class="admin-agent-file-card" data-admin-file-card="${esc(x.id)}" tabindex="0" role="button" aria-expanded="false"><b>${esc(x.title||((x.category||'ملک')+' · '+(x.area||'')))}</b> <span class="badge">فایل مشاور</span><small>${esc(x.deal_group||'')} · ${esc(x.area||'')} · ${esc(formatSlashNumber(x.area_m2||'')||'—')} متر</small><small>${esc(formatNumericDisplay(x.price_text||'قیمت ثبت نشده'))}</small>${x.deal_group==='رهن و اجاره'?`<small class="rent-values">رهن: ${esc(formatSlashNumber(x.deposit_amount||0))} · اجاره: ${esc(formatSlashNumber(x.monthly_rent||0))}</small>`:''}${pricePerMeterDisplay(x.price_text,x.area_m2)?`<small class="price-per-meter">${esc(pricePerMeterDisplay(x.price_text,x.area_m2))}</small>`:''}<div class="admin-agent-file-details hidden"><small>دسته‌بندی: ${esc(x.category||'—')} · خواب: ${esc(x.bedrooms??'—')} · طبقه: ${esc(x.floor||'—')}</small>${x.deal_group==='رهن و اجاره'?`<small>مبلغ رهن: ${esc(formatSlashNumber(x.deposit_amount||0))} تومان · اجاره ماهانه: ${esc(formatSlashNumber(x.monthly_rent||0))} تومان</small>`:''}<small>ثبت‌کننده: ${x.owner?.phone?tel(x.owner.phone,displayName(x.owner.full_name)):esc(displayName(x.owner?.full_name)||'—')}</small>${x.owner_phone?`<small>تلفن مالک: ${tel(x.owner_phone)}</small>`:''}${x.description?`<p>${esc(x.description)}</p>`:''}${await photoMarkup('agent',x.id)}<div class="row-actions"><label>ارجاع به مشاور<select data-assign-file="${x.id}"><option value="">بدون ارجاع اختصاصی</option>${(window.__agentOptions||[]).map(a=>`<option value="${a.id}" ${x.assigned_consultant_id===a.id?'selected':''}>${esc(displayName(a.full_name))}</option>`).join('')}</select></label><div class="row-actions"><button type="button" class="primary" data-share-file="${x.id}">انتشار برای همه</button><button type="button" class="secondary" data-unshare-file="${x.id}">لغو انتشار/ارجاع</button>${(admin()||(internalManager()&&x.owner_consultant_id===user.id))?`<button type="button" class="ok" data-admin-file-edit="${x.id}">ویرایش کامل فایل</button><button type="button" class="danger" data-admin-file-delete="${x.id}">حذف فایل</button>`:''}</div></div></div><small class="file-open-hint">برای مشاهده جزئیات لمس کنید</small></article>`)).then(a=>a.join('')) || '<p class="muted">فایل مشاوری ثبت نشده است.</p>';
  applyAdminListSearch('adminPropertySearch','adminPropertyList');
}
$('#adminPropertyList')?.addEventListener('click',async e=>{
 const card=e.target.closest('[data-admin-file-card]');
 if(card&&!e.target.closest('button,a,input,select,label')){const detail=card.querySelector('.admin-agent-file-details');if(detail){detail.classList.toggle('hidden');card.setAttribute('aria-expanded',String(!detail.classList.contains('hidden')));}return;}
 const edit=e.target.closest('[data-admin-file-edit]');if(edit){const row=adminPropertyRows.find(x=>x.id===edit.dataset.adminFileEdit);if(!admin()&&!(internalManager()&&row?.owner_consultant_id===user.id))return bad('مدیر داخلی فقط فایل‌هایی را که خودش برای دفتر ثبت کرده ویرایش می‌کند.');openPropertyEdit(edit.dataset.adminFileEdit);return;}
 const photoDel=e.target.closest('[data-admin-photo-delete]');if(photoDel){
   if(!admin())return bad('حذف عکس فقط برای مدیر اصلی مجاز است.');
   if(!confirm('این عکس از فایل حذف شود؟'))return;
   const path=photoDel.dataset.photoPath;
   const {error}=await sb.from('property_photos').delete().eq('id',photoDel.dataset.adminPhotoDelete);
   if(error)return bad(faErr(error));
   const storage=await sb.storage.from(PHOTO_BUCKET).remove([path]);
   if(storage.error)return bad('رکورد عکس حذف شد اما پاک‌کردن فایل تصویری از فضای ذخیره‌سازی ناموفق بود: '+faErr(storage.error));
   ok('عکس حذف شد.');await loadAdminProperties();return;
 }
 const del=e.target.closest('[data-admin-file-delete]');if(del){const row=adminPropertyRows.find(x=>x.id===del.dataset.adminFileDelete);if(!admin()&&!(internalManager()&&row?.owner_consultant_id===user.id))return bad('مدیر داخلی فقط فایل‌های ثبت‌شده توسط خودش را حذف می‌کند.');if(!confirm('فایل ملکی حذف شود؟'))return;const {error}=await sb.from('properties').delete().eq('id',del.dataset.adminFileDelete);if(error)return bad(faErr(error));ok('فایل حذف شد.');await loadAdminProperties();return;}
 const share=e.target.closest('[data-share-file]'),unshare=e.target.closest('[data-unshare-file]');if(!share&&!unshare)return;
 if(!canManageFiles())return bad('دسترسی ندارید.');
 const id=share?share.dataset.shareFile:unshare.dataset.unshareFile;
 const {error}=await sb.from('properties').update(share?{visibility:'shared'}:{visibility:'personal',assigned_consultant_id:null}).eq('id',id);
 if(error)return bad(faErr(error)); ok(share?'فایل برای همه مشاوران منتشر شد.':'انتشار و ارجاع فایل لغو شد.'); await loadAdminProperties();
});
$('#adminPropertyList')?.addEventListener('change',async e=>{
 const sel=e.target.closest('[data-assign-file]'); if(!sel)return; if(!canManageFiles())return bad('دسترسی ندارید.');
 const {error}=await sb.from('properties').update({assigned_consultant_id:sel.value||null,visibility:'personal'}).eq('id',sel.dataset.assignFile);
 if(error)return bad(faErr(error)); ok(sel.value?'فایل به مشاور انتخاب‌شده ارجاع شد.':'ارجاع اختصاصی لغو شد.'); await loadAdminProperties();
});
let adminClientRows=[];
async function loadAdminClients() {
  if (!canManageFiles()) return;
  const {data,error}=await sb.from('clients').select('*').order('created_at',{ascending:false}).limit(500);
  if(error) return bad(faErr(error));
  adminClientRows=data||[];
  adminClientRows.forEach(x=>{if(!allClients.some(c=>c.id===x.id))allClients.push(x);});
  const ids=[...new Set((data||[]).map(x=>x.consultant_id).filter(Boolean))]; const pr=ids.length?await sb.from('profiles').select('id,full_name,phone').in('id',ids):{data:[]}; const names=Object.fromEntries((pr.data||[]).map(x=>[x.id,x.full_name]));
  $('#adminClientList').innerHTML=(data||[]).map(x=>`<article class="admin-client-card" data-admin-client-card="${esc(x.id)}"><b>${esc(x.customer_name)}</b><small>${x.phone?tel(x.phone):'—'} · ${esc(x.deal_group||'')}</small><small>درخواست: ${esc(x.requirement||'—')} · بودجه: ${esc(formatNumericDisplay(x.budget||'—'))}</small>${x.source?`<small>منبع آشنایی: ${esc(x.source)}</small>`:''}${x.notes?`<small>توضیحات: ${esc(x.notes)}</small>`:''}<small>مرحله: ${esc(x.current_stage||'—')} · مشاور: ${pr.data?.find(p=>p.id===x.consultant_id)?.phone?tel(pr.data.find(p=>p.id===x.consultant_id).phone,displayName(names[x.consultant_id])):esc(displayName(names[x.consultant_id])||'—')}</small>${admin()?`<div class="row-actions"><button type="button" class="ok" data-admin-client-edit="${x.id}">ویرایش مشتری</button><button type="button" class="danger" data-admin-client-delete="${x.id}">حذف مشتری</button></div>`:''}</article>`).join('') || '<p class="muted">مشتری‌ای ثبت نشده است.</p>';
  applyAdminListSearch('adminClientSearch','adminClientList');
}
function applyAdminListSearch(inputId,listId){const q=($('#'+inputId)?.value||'').trim().toLocaleLowerCase();document.querySelectorAll('#'+listId+' > article').forEach(card=>{card.hidden=!!q&&!card.textContent.toLocaleLowerCase().includes(q);});}
['adminPropertySearch','adminClientSearch','adminCooperationSearch'].forEach(id=>document.getElementById(id)?.addEventListener('input',()=>applyAdminListSearch(id,({adminPropertySearch:'adminPropertyList',adminClientSearch:'adminClientList',adminCooperationSearch:'adminCooperationList'})[id])));

$('#adminClientList')?.addEventListener('click',async e=>{
 const edit=e.target.closest('[data-admin-client-edit]'),del=e.target.closest('[data-admin-client-delete]');
 if(!edit&&!del)return;
 if(!admin())return bad('این عملیات فقط برای مدیر اصلی مجاز است.');
 const id=(edit||del).dataset.adminClientEdit||(edit||del).dataset.adminClientDelete;
 const row=adminClientRows.find(x=>x.id===id);if(!row)return bad('پرونده مشتری پیدا نشد.');
 if(edit){if(!allClients.some(x=>x.id===id))allClients.push(row);openClientEdit(id);return;}
 if(!confirm('این مشتری از بانک مشتریان حذف شود؟ این عملیات قابل بازگشت نیست.'))return;
 const {error}=await sb.from('clients').delete().eq('id',id);if(error)return bad(faErr(error));
 allClients=allClients.filter(x=>x.id!==id);ok('مشتری حذف شد.');await loadAdminClients();
});

async function loadAdminCooperation() {
  if (!canManageFiles()) return;
  const {data,error}=await sb.from('cooperation_requests').select('*').order('created_at',{ascending:false}).limit(500);
  if(error) return bad(faErr(error));
  const ids=(data||[]).map(x=>x.id); const rr=ids.length?await sb.from('cooperation_responses').select('request_id,consultant_id,message,created_at,responder:profiles!cooperation_responses_consultant_id_fkey(full_name,phone)').in('request_id',ids):{data:[]}; const by={}; (rr.data||[]).forEach(z=>(by[z.request_id]??=[]).push(z));
  $('#adminCooperationList').innerHTML=(data||[]).map(x=>`<article><b>${esc(x.customer_ref)}</b><small>${esc(x.deal_group||'')} · ${esc(x.area||'')} · ${esc(formatNumericDisplay(x.budget||''))}</small><small>وضعیت: ${esc(x.status||'در جریان')} · ${formatTimestampJalali(x.created_at)}</small><small>${esc(x.details||'')}</small><h4>پاسخ مشاوران</h4>${(by[x.id]||[]).map(z=>`<p>${z.responder?.phone?tel(z.responder.phone,displayName(z.responder?.full_name)):esc(displayName(z.responder?.full_name))}<br>${esc(z.message||'اعلام آمادگی')}</p>`).join('')||'<small>هنوز پاسخی ثبت نشده است.</small>'}<div class="row-actions"><button type="button" data-admin-coop-status="${x.id}" data-status="reviewed">علامت‌گذاری بررسی شد</button><button type="button" class="danger" data-admin-coop-delete="${x.id}">حذف درخواست</button></div></article>`).join('') || '<p class="muted">درخواست همکاری‌ای ثبت نشده است.</p>';
  applyAdminListSearch('adminCooperationSearch','adminCooperationList');
}
$('#adminCooperationList')?.addEventListener('click',async e=>{ const st=e.target.closest('[data-admin-coop-status]'),del=e.target.closest('[data-admin-coop-delete]'); if(!st&&!del)return; if(!canManageFiles())return bad('دسترسی ندارید.'); if(del){if(!admin())return bad('حذف درخواست فقط برای مدیر اصلی مجاز است.'); if(!confirm('درخواست همکاری حذف شود؟'))return; const {error}=await sb.from('cooperation_requests').delete().eq('id',del.dataset.adminCoopDelete); if(error)return bad(faErr(error));} else {const {error}=await sb.from('cooperation_requests').update({status:'reviewed'}).eq('id',st.dataset.adminCoopStatus); if(error)return bad(faErr(error));} ok('تغییر ثبت شد.'); await loadAdminCooperation(); });
async function runAdminPerformance() {
  if (!admin()) return;
  let from,to;try{from=jalaliToIso($('#adminPerformanceStart')?.value||isoToJalali(jalaliYearBounds().start));to=jalaliToIso($('#adminPerformanceEnd')?.value||jalaliToday());}catch(err){return bad(err.message);}
  if(from>to) return bad('تاریخ شروع نباید بعد از تاریخ پایان باشد.');
  const {data,error}=await sb.rpc('get_admin_consultant_performance_range',{p_start_date:from,p_end_date:to});
  if(error) return bad(faErr(error)+' — برای گزارش بازه‌ای، SQL تکمیلی همراه بسته باید اجرا شود.');
  const rows=data||[];
  const pct=(n,d)=>d?Math.round(100*n/d):0;
  $('#adminReportList').innerHTML=rows.map(x=>`
    <article class="admin-performance-row"><div class="performance-head"><b>${esc(x.consultant_name)}</b><strong>${Number(x.score||0).toFixed(1)} امتیاز · رتبه ${x.rank_no||'—'}</strong></div>
      <div class="performance-metrics"><span>درآمد ثبت‌شده: <b>${Number(x.income_amount||0).toLocaleString('fa-IR')} تومان</b></span><span>بازدید: <b>${x.visit_count}</b></span><span>نشست: <b>${x.meeting_count}</b></span><span>قرارداد: <b>${x.contract_count}</b></span></div>
      <small class="muted">تماس: ${x.contact_count} · تبدیل‌ها: ${pct(x.visit_count,x.contact_count)}٪ / ${pct(x.meeting_count,x.visit_count)}٪ / ${pct(x.contract_count,x.meeting_count)}٪</small>
    </article>`).join('')||'<p class="muted">در این بازه فعالیتی ثبت نشده است.</p>';
  $('#adminPerformanceMonthLabel').textContent=`گزارش از ${isoToJalali(from)} تا ${isoToJalali(to)}`;
  await loadAdminHonors();
}
async function loadAdminHonors(){
 const m=jalaliMonthBounds(jalaliMonthToday()),y=jalaliYearBounds();
 const {data,error}=await sb.rpc('get_admin_consultant_honors_range',{p_month_start:m.start,p_month_end:m.end,p_year_start:y.start,p_year_end:y.end});
 if(error){$('#adminHonorReport').innerHTML='<p class="muted">خطا در محاسبه واریزی‌ها: '+esc(faErr(error))+'</p>';return;}
 $('#adminHonorReport').innerHTML=(data||[]).map(x=>`<article><b>${esc(x.consultant_name)}</b><small>واریزی تأییدشده ماه: ${Number(x.monthly_total||0).toLocaleString('fa-IR')} تومان · رتبه ماه: ${x.monthly_rank||'—'}</small><small>واریزی تأییدشده سال: ${Number(x.yearly_total||0).toLocaleString('fa-IR')} تومان · رتبه سال: ${x.yearly_rank||'—'}</small><small>بازدید: ${x.visit_count} · نشست: ${x.meeting_count}</small></article>`).join('')||'<p class="muted">داده‌ای ثبت نشده است.</p>';
}
$('#adminPerformanceStart')?.addEventListener('change',runAdminPerformance);
$('#adminPerformanceEnd')?.addEventListener('change',runAdminPerformance);
$('#runAdminReport')?.addEventListener('click',runAdminPerformance);


// ============================================
// فرم‌های تخصصی ۸ زونکن مدیر
const MANAGER_FOLDER_FIELDS = {
  1:[['name','نام و نام خانوادگی'],['phone1','شماره تلفن اول','tel'],['phone2','شماره تلفن دوم','tel'],['job','شغل'],['address','نشانی']],
  2:[['owner','نام مالک'],['phone1','تلفن مالک','tel'],['phone2','تلفن دوم مالک','tel'],['tower','نام برج'],['unit_no','شماره واحد'],['area','متراژ (متر)','number'],['bedrooms','تعداد خواب','number'],['floor','طبقه','number'],['price','قیمت فروش (تومان)','number'],['address','نشانی / محله']],
  3:[['owner','نام مالک'],['phone1','تلفن مالک','tel'],['phone2','تلفن دوم مالک','tel'],['land_type','نوع زمین'],['area','متراژ (متر)','number'],['frontage','عرض بر'],['price','قیمت فروش (تومان)','number'],['address','نشانی / موقعیت']],
  4:[['owner','نام مالک / نماینده'],['phone1','تلفن اول','tel'],['phone2','تلفن دوم','tel'],['tower','نام ساختمان'],['area','متراژ (متر)','number'],['floor','طبقه','number'],['office_type','نوع دفتر کار'],['price','قیمت فروش (تومان)','number'],['address','نشانی']],
  5:[['owner','نام مالک'],['phone1','تلفن اول','tel'],['phone2','تلفن دوم','tel'],['shop_type','نوع مغازه'],['area','متراژ (متر)','number'],['frontage','عرض بر'],['floor','طبقه / موقعیت'],['price','قیمت فروش (تومان)','number'],['address','نشانی']],
  6:[['owner','نام مالک'],['phone1','تلفن اول','tel'],['phone2','تلفن دوم','tel'],['land_area','مساحت زمین (متر)','number'],['built_area','زیربنای موجود (متر)','number'],['width','عرض ملک'],['price','قیمت فروش (تومان)','number'],['address','نشانی']],
  7:[['owner','نام مالک'],['phone1','تلفن اول مالک','tel'],['phone2','تلفن دوم مالک','tel'],['tower','نام برج'],['unit_no','شماره واحد'],['area','متراژ (متر)','number'],['bedrooms','تعداد خواب','number'],['floor','طبقه','number'],['deposit','مبلغ رهن (تومان)','number'],['rent','اجاره ماهانه (تومان)','number'],['address','نشانی / محله']],
  9:[['tenant','نام مستأجر'],['owner','نام موجر'],['phone1','تلفن اول','tel'],['phone2','تلفن دوم','tel'],['address','نشانی ملک'],['area','متراژ (متر)','number'],['deposit','مبلغ رهن (تومان)','number'],['rent','اجاره ماهانه (تومان)','number'],['contract_date','تاریخ قرارداد','date'],['end_date','تاریخ پایان قرارداد','date'],['reminder_date','تاریخ یادآوری','date'],['archive_date','تاریخ بایگانی','date']]
};
const MANAGER_ARCHIVE_CARD_RENDER_VERSION = '2026-12-20-compact-cards-v3';
const managerArchiveCache = new Map();
let managerArchiveSortDirection = 'asc';
async function fetchAllManagerArchiveRows(){let rows=[],from=0;while(true){const {data,error}=await sb.from('manager_archive_items').select('id,folder_no,title,reference_no,details,data,created_at').order('created_at',{ascending:false}).range(from,from+999);if(error)throw error;rows=rows.concat(data||[]);if(!data||data.length<1000)break;from+=1000;}return rows;}
async function uploadManagerArchivePhotos(archiveId,fileList){const files=Array.from(fileList||[]);if(files.length&&!archiveId)throw new Error('شناسه پرونده برای ذخیره عکس موجود نیست.');if(files.length>4)throw new Error('حداکثر چهار عکس برای هر پرونده مجاز است.');if(files.length){const count=await sb.from('manager_archive_photos').select('id',{count:'exact',head:true}).eq('archive_item_id',archiveId);if(count.error)throw count.error;if((count.count||0)+files.length>4)throw new Error('این پرونده چهار عکس دارد و امکان افزودن عکس بیشتر نیست.');}for(let i=0;i<files.length;i++){const f=files[i];if(!f.type.startsWith('image/'))throw new Error('فقط فایل تصویری قابل قبول است.');if(f.size>8*1024*1024)throw new Error('حجم هر عکس باید کمتر از ۸ مگابایت باشد.');const ext=(f.name.split('.').pop()||'jpg').replace(/[^a-z0-9]/gi,'').toLowerCase()||'jpg';const path=`manager-archive/${user.id}/${archiveId}/${Date.now()}-${i}.${ext}`;const up=await sb.storage.from(PHOTO_BUCKET).upload(path,f,{upsert:false,contentType:f.type});if(up.error)throw up.error;const ins=await sb.from('manager_archive_photos').insert({archive_item_id:archiveId,uploaded_by:user.id,storage_path:path,photo_order:i+1});if(ins.error)throw ins.error;}}
async function managerArchivePhotoMarkup(id){const {data,error}=await sb.from('manager_archive_photos').select('storage_path,photo_order').eq('archive_item_id',id).order('photo_order');if(error||!data?.length)return '';const urls=await Promise.all(data.map(x=>signedPhoto(x.storage_path)));return `<div class="property-photos">${urls.filter(Boolean).map((u,i)=>`<a href="${u}" target="_blank" rel="noopener"><img src="${u}" alt="تصویر پرونده ${i+1}" loading="lazy"></a>`).join('')}</div>`;}
const managerField = (key,label,type='text') => `<label>${esc(label)}<input name="${key}" type="${type==='date'||type==='number'?'text':type}" ${type==='date'?'data-jalali-date readonly placeholder="انتخاب تاریخ شمسی" inputmode="none"':''} ${type==='number'?'data-group-number inputmode="numeric" placeholder="مثلاً ۱/۵۰۰/۰۰۰"':''} ${type==='tel'?'inputmode="tel"':''}></label>`;
function buildManagerArchiveForm(folderNo){
 const host=$('#managerArchiveFields'); if(!host)return;
 const fields=MANAGER_FOLDER_FIELDS[folderNo]||[];
 host.innerHTML=fields.map(([k,l,t])=>managerField(k,l,t||'text')).join('') + '<label class="span2">عکس فایل / مدرک قرارداد<input type="file" name="archive_photos" accept="image/*" multiple></label><small class="muted span2">حداکثر ۴ عکس، هر عکس تا ۸ مگابایت</small>'; 
 const title=$('#managerArchiveTitle');
 
}
function clearManagerArchiveForm(){const f=$('#managerArchiveForm');if(!f)return;const folder=$('#managerArchiveFolder').value;f.reset();$('#managerArchiveFolder').value=folder;f.elements.archive_id.value='';const b=f.querySelector('button[type="submit"]');if(b)b.textContent='ثبت پرونده';}
function showManagerArchiveForm(){
  $('#managerArchiveListPage')?.classList.add('hidden');
  $('#managerArchiveFormPage')?.classList.remove('hidden');
  $('#managerArchiveForm')?.scrollIntoView({behavior:'smooth',block:'start'});
}
function closeManagerArchiveForm(){
  clearManagerArchiveForm();
  $('#managerArchiveFormPage')?.classList.add('hidden');
  $('#managerArchiveListPage')?.classList.remove('hidden');
}
function exitManagerArchive(){
  $('#managerArchivePanel')?.classList.add('hidden');
  adminView('overview');
}
document.addEventListener('click', e => {
 const b=e.target.closest('[data-folder-view]'); if(!b)return;
 if(!admin())return toast('این بایگانی فقط برای مدیر است.');
 const view=b.dataset.folderView;
 const selectedFolder=Number(b.dataset.folderNo);

 const panel=$('#managerArchivePanel'); if(!panel)return;
 document.querySelectorAll('.admin-view').forEach(x=>x.classList.add('hidden'));
 document.querySelectorAll('[data-admin-view]').forEach(x=>x.classList.remove('active'));
 const no=Number(b.dataset.folderNo);
 if(no===9){managerArchiveSortDirection='asc';const sortButton=$('#managerArchiveSort');if(sortButton)sortButton.textContent='مرتب‌سازی: قدیمی به جدید';}
 if(!Number.isInteger(no)||!MANAGER_FOLDER_FIELDS[no])return toast('شناسه زونکن معتبر نیست.');
 $('#managerArchiveFolder').value=String(no); const sortButton=$('#managerArchiveSort');if(sortButton)sortButton.classList.toggle('hidden',no!==9); $('#managerArchiveTitle').textContent=b.querySelector('b')?.textContent||'زونکن مدیر';
 buildManagerArchiveForm(no); clearManagerArchiveForm(); panel.classList.remove('hidden');
 $('#managerArchiveFormPage')?.classList.add('hidden'); $('#managerArchiveListPage')?.classList.remove('hidden');
 const search=$('#managerArchiveSearch');if(search)search.value='';const globalSearch=$('#managerGlobalPhoneSearch');if(globalSearch)globalSearch.value='';$('#managerGlobalResults').innerHTML='';loadManagerArchive(no); return;
});
async function loadManagerArchive(folderNo){
 if(!admin()||!folderNo)return;
 let data;try{data=(await fetchAllManagerArchiveRows()).filter(x=>Number(x.folder_no)===Number(folderNo));}catch(error){$('#managerArchiveList').innerHTML=`<p class="muted">${esc(faErr(error))}</p>`;return;}
 managerArchiveCache.clear();(data||[]).forEach(x=>managerArchiveCache.set(String(x.id),x)); const sortButton=$('#managerArchiveSort');if(sortButton)sortButton.classList.toggle('hidden',Number(folderNo)!==9); renderManagerArchiveList();
}
function renderManagerArchiveList(){
 const host=$('#managerArchiveList');if(!host)return;
 const folderNo=Number($('#managerArchiveFolder')?.value);
 const q=($('#managerArchiveSearch')?.value||'').trim().toLocaleLowerCase('fa');
 const rows=[...managerArchiveCache.values()].filter(x=>JSON.stringify([x.title,x.data||{},x.details]).toLocaleLowerCase('fa').includes(q));
 if(folderNo===9)rows.sort((a,b)=>{const da=a.data?.archive_date||a.created_at?.slice(0,10)||'9999-12-31';const db=b.data?.archive_date||b.created_at?.slice(0,10)||'9999-12-31';return managerArchiveSortDirection==='asc'?da.localeCompare(db):db.localeCompare(da);});
 else rows.sort((a,b)=>(b.created_at||'').localeCompare(a.created_at||''));
 if(!rows.length){host.innerHTML='<p class="muted">پرونده‌ای مطابق جست‌وجو پیدا نشد.</p>';return;}
 const pageRows=rows;
 const fields=MANAGER_FOLDER_FIELDS[folderNo]||[];
 const today=new Date();today.setHours(0,0,0,0);
 const val=(key,value,type)=>{
  if(value==null||value==='')return '';
  if(type==='date')return isoToJalali(value);
  if(type==='number')return formatSlashNumber(value);
  return formatNumericDisplay(value);
 };
 host.innerHTML='<div class="manager-archive-card-grid">'+pageRows.map(x=>{
  const d=(x.data&&typeof x.data==='object'&&!Array.isArray(x.data))?x.data:{};
  const title=x.title||d.name||d.owner||d.project||d.tenant||d.builder||'پرونده';
  const phones=[d.phone1,d.phone2].filter(Boolean).map(n=>`<a href="tel:${esc(String(n).replace(/[^+0-9]/g,''))}">${esc(n)}</a>`).join(' · ');
  const get=(key)=>{const f=fields.find(a=>a[0]===key);return val(key,d[key],f?.[2]);};
  const address=get('address');
  const primary=[];
  if(address)primary.push('📍 '+address);
  for(const key of ['tower','unit_no','area','land_area','built_area','price','deposit','rent']){
   if(!d[key])continue;
   let v=get(key);
   if(['area','land_area','built_area'].includes(key))v+=' متر';
   if(['price','deposit','rent'].includes(key))v+=' تومان';
   primary.push(v);
  }
  const secondary=[];
  for(const key of ['bedrooms','floor','frontage','width','land_type','office_type','shop_type','job','contract_date','end_date']){
   if(!d[key])continue;
   let v=get(key);
   if(['frontage','width'].includes(key))v+=' متر';
   if(key==='bedrooms')v+=' خواب';
   secondary.push(v);
  }
  const detailItems=fields.filter(([key])=>d[key]!==undefined&&d[key]!==null&&String(d[key]).trim()!=='').map(([key,label,type])=>`<div class="manager-archive-detail-item"><small>${esc(label)}</small><b>${esc(val(key,d[key],type))}</b></div>`).join('');
  const notesDetail=d.notes?`<div class="manager-archive-detail-notes"><small>توضیحات تکمیلی</small><p>${esc(d.notes)}</p></div>`:'';
  let reminderMarkup='';
  if(folderNo===9){
   const reminderDate=d.reminder_date||null;
   const due=reminderDate?new Date(reminderDate+'T00:00:00'):addMonthsShared(d.contract_date||d.archive_date,11);
   if(due&&!Number.isNaN(due.getTime())){
    const days=Math.ceil((due.getTime()-today.getTime())/86400000);
    if(days<=0)reminderMarkup='<div class="rental-reminder overdue">اخطار پیگیری: موعد ۱۱ماهه قرارداد رسیده است</div>';
    else if(days<=30)reminderMarkup=`<div class="rental-reminder soon">اخطار پیگیری: ${days.toLocaleString('fa-IR')} روز تا موعد ۱۱ماهه</div>`;
    else reminderMarkup=`<div class="muted">موعد پیگیری: ${isoToJalali(due.toISOString().slice(0,10))}</div>`;
   }
  }
  const compact=true;const compactLine=[d.area?`متراژ ${val('area',d.area,'number')} متر`: '',d.bedrooms?`${val('bedrooms',d.bedrooms,'number')} خواب`:'',d.floor?`طبقه ${val('floor',d.floor,'number')}`:''].filter(Boolean).join(' · ');const moneyLine=[d.price?`قیمت ${val('price',d.price,'number')} تومان`:'',d.deposit?`رهن ${val('deposit',d.deposit,'number')} تومان`:'',d.rent?`اجاره ${val('rent',d.rent,'number')} تومان`:''].filter(Boolean).join(' · ');const managerArea=d.area||d.land_area||d.built_area;const perMeter=(folderNo>=2&&folderNo<=6)?pricePerMeterDisplay(d.price,managerArea):'';const locationLine=[d.address,d.tower].filter(Boolean).join(' / ');const archiveLine=d.archive_date?`تاریخ بایگانی: ${val('archive_date',d.archive_date,'date')}`:'';return `<article class="manager-archive-record ${compact?'manager-archive-compact':''}" data-archive-card="${esc(x.id)}" data-archive-rent-card="${folderNo===7?'1':'0'}" tabindex="0" role="button" aria-expanded="false" title="${folderNo===7?'برای بایگانی، کارت را لمس ممتد کنید':'برای مشاهده اطلاعات کامل لمس کنید'}"><b>${esc(title)}</b>${compact?`<div class="manager-compact-line">${esc(compactLine||primary.slice(0,1).join(' · ')||'اطلاعات پرونده')}</div><div class="manager-compact-line">${esc(moneyLine||primary.slice(1,2).join(' · '))}</div>${perMeter?`<div class="manager-compact-line price-per-meter">${esc(perMeter)}</div>`:''}<div class="manager-compact-line">${esc(locationLine||secondary.slice(0,1).join(' · '))}</div><div class="manager-compact-line">${esc(archiveLine)}</div>`:''}${phones?`<div class="muted">${phones}</div>`:''}${reminderMarkup}<div class="muted">ثبت: ${formatTimestampJalali(x.created_at)}</div><div class="manager-archive-full-details hidden"><div class="manager-archive-detail-grid">${detailItems}</div>${notesDetail}</div><div data-archive-photos="${esc(x.id)}"></div><div class="row-actions"><button type="button" data-archive-edit="${esc(x.id)}">ویرایش</button>${folderNo===7?`<button type="button" class="rent-archive-action hidden" data-rent-archive="${esc(x.id)}">انتقال به بایگانی</button>`:''}${folderNo>=2&&folderNo<=7?`<button type="button" data-publish-all="${esc(x.id)}">ارجاع به همه</button><button type="button" data-publish-one="${esc(x.id)}">انتقال به مشاور</button>`:''}<button type="button" class="danger" data-archive-delete="${esc(x.id)}">حذف پرونده</button></div></article>`;
 }).join('')+'</div>'+`<div class="manager-archive-count">${rows.length.toLocaleString('fa-IR')} پرونده · نمایش همه پرونده‌ها در همین صفحه${folderNo===9?(managerArchiveSortDirection==='asc'?' · قدیمی به جدید':' · جدید به قدیمی'):''}</div>`;
 host.querySelectorAll('[data-archive-photos]').forEach(async el=>{el.innerHTML=await managerArchivePhotoMarkup(el.dataset.archivePhotos);});
}

$('#managerArchiveSearch')?.addEventListener('input',renderManagerArchiveList);
$('#managerArchiveSort')?.addEventListener('click',()=>{managerArchiveSortDirection=managerArchiveSortDirection==='asc'?'desc':'asc';const b=$('#managerArchiveSort');if(b)b.textContent=managerArchiveSortDirection==='asc'?'مرتب‌سازی: قدیمی به جدید':'مرتب‌سازی: جدید به قدیمی';renderManagerArchiveList();});
function normalizePhone(value){return latinDigits(String(value||'')).replace(/\D/g,'').replace(/^0098/,'0').replace(/^98/,'0');}
$('#managerGlobalPhoneSearch')?.addEventListener('input',async e=>{if(!admin())return;const raw=e.target.value.trim(),needle=normalizePhone(raw),host=$('#managerGlobalResults');if(raw.length<3){host.innerHTML='';return;}let data;try{data=await fetchAllManagerArchiveRows();}catch(error){host.innerHTML=`<p class="error-text">${esc(faErr(error))}</p>`;return;}const matches=(data||[]).filter(x=>{const d=x.data||{};if(needle.length>=3)return [d.phone1,d.phone2].some(p=>normalizePhone(p).includes(needle));return JSON.stringify([x.title,d,x.details]).toLocaleLowerCase('fa').includes(raw.toLocaleLowerCase('fa'));});host.innerHTML=matches.map(x=>{const d=x.data||{};const phones=[d.phone1,d.phone2].filter(Boolean).map(n=>tel(n)).join(' · ');return `<article class="manager-archive-record"><b>${esc(x.title||d.name||d.owner||'پرونده')}</b><small>زونکن شماره ${x.folder_no}</small>${phones?`<div class="archive-phones">${phones}</div>`:''}<div class="row-actions"><button type="button" data-global-archive-edit="${x.id}">بازکردن پرونده</button></div></article>`;}).join('')||'<p class="muted">پرونده‌ای با این شماره یا مشخصات پیدا نشد.</p>';host.querySelectorAll('[data-global-archive-edit]').forEach(btn=>btn.addEventListener('click',()=>{const x=matches.find(r=>r.id===btn.dataset.globalArchiveEdit);if(!x)return;$('#managerArchiveFolder').value=String(x.folder_no);$('#managerArchiveTitle').textContent=`زونکن ${x.folder_no}`;buildManagerArchiveForm(x.folder_no);clearManagerArchiveForm();const f=$('#managerArchiveForm'),d=x.data||{};Object.entries(d).forEach(([k,val])=>{if(f.elements[k]){const field=(MANAGER_FOLDER_FIELDS[x.folder_no]||[]).find(z=>z[0]===k);f.elements[k].value=field?.[2]==='date'&&val?isoToJalali(val):field?.[2]==='number'?formatSlashNumber(val):val;}});f.elements.archive_id.value=x.id;showManagerArchiveForm();}));});
$('#managerArchiveCancel')?.addEventListener('click',closeManagerArchiveForm);
$('#managerArchiveBack')?.addEventListener('click',closeManagerArchiveForm);
$('#managerArchiveAdd')?.addEventListener('click',()=>{clearManagerArchiveForm();showManagerArchiveForm();});
$('#managerArchiveExit')?.addEventListener('click',exitManagerArchive);
$('#managerArchiveForm')?.addEventListener('submit',async e=>{
 e.preventDefault();if(!admin())return bad('فقط مدیر مجاز است.');const f=e.currentTarget,folderNo=Number($('#managerArchiveFolder').value);
 const data={};try{(MANAGER_FOLDER_FIELDS[folderNo]||[]).forEach(([k,,t])=>{if(f.elements[k]){const raw=f.elements[k].value.trim();if(t==='date'&&raw)data[k]=jalaliToIso(raw);else if(t==='number'&&raw)data[k]=parseLocalNumber(raw);else data[k]=raw;}});}catch(err){return bad(err.message);}data.notes=f.elements.notes.value.trim();
 const title=data.name||data.owner||data.builder||data.project||data.tenant||data.title||data.agent||data.property||data.tower||data.address||'پرونده جدید';
 const normPhone=x=>latinDigits(String(x||'')).replace(/\D/g,'').replace(/^0098/,'0').replace(/^98/,'0');
 const newPhones=[data.phone1,data.phone2].map(normPhone).filter(Boolean);
 if(newPhones.length){let existing;try{existing=await fetchAllManagerArchiveRows();}catch(phoneErr){return bad(faErr(phoneErr));}const matches=(existing||[]).filter(row=>row.id!==f.elements.archive_id.value&&[row.data?.phone1,row.data?.phone2].map(normPhone).some(n=>n&&newPhones.includes(n)));if(matches.length){const details=matches.map(row=>`زونکن ${row.folder_no}: ${row.title||'پرونده'}`).join('\n');if(!confirm('این شماره تلفن قبلاً در زونکن دیگری ثبت شده است:\n'+details+'\nآیا با وجود پرونده‌های قبلی ادامه می‌دهید؟'))return;}}
 // کلیدهای سیستمی (منبع فایل و سابقه ارسال) هنگام ویرایش حفظ شوند
  Object.entries(managerArchiveCache.get(String(f.elements.archive_id.value))?.data||{}).forEach(([k,val])=>{if(k==='source_property_id'||k.startsWith('sent_'))data[k]=val;});
  const payload={folder_no:folderNo,title,reference_no:null,details:data.notes||null,data,created_by:user.id};
 const id=f.elements.archive_id.value;let result,archiveId=id;
 if(id)result=await sb.from('manager_archive_items').update({title,details:data.notes||null,data}).eq('id',id);
 else {result=await sb.from('manager_archive_items').insert(payload).select('id').single();archiveId=result.data?.id;}
 if(result.error)return bad(faErr(result.error));try{await uploadManagerArchivePhotos(archiveId,f.elements.archive_photos?.files);}catch(err){return bad('پرونده ذخیره شد اما بارگذاری عکس کامل نشد: '+faErr(err));}clearManagerArchiveForm();$('#managerArchiveFormPage')?.classList.add('hidden');$('#managerArchiveListPage')?.classList.remove('hidden');ok(id?'پرونده ویرایش شد.':'پرونده ثبت شد.');await loadManagerArchive(folderNo);if(folderNo===9)await rentDueAlert();
});

let rentLongPressTimer=null, rentLongPressTriggered=false;
$('#managerArchiveList')?.addEventListener('pointerdown',e=>{const card=e.target.closest('[data-archive-rent-card="1"]');if(!card||e.target.closest('button,a,input'))return;rentLongPressTriggered=false;clearTimeout(rentLongPressTimer);rentLongPressTimer=setTimeout(()=>{rentLongPressTriggered=true;const id=card.dataset.archiveCard;card.classList.add('rent-press-ready');card.querySelector('[data-rent-archive]')?.classList.remove('hidden');toast('برای انتقال به بایگانی، دکمه «انتقال به بایگانی» را بزنید.');},650);});
['pointerup','pointercancel','pointerleave'].forEach(ev=>$('#managerArchiveList')?.addEventListener(ev,()=>clearTimeout(rentLongPressTimer)));
$('#managerArchiveList')?.addEventListener('click',e=>{const b=e.target.closest('[data-rent-archive]');if(!b)return;openRentArchiveDialog(b.dataset.rentArchive);});
function openRentArchiveDialog(id){const x=managerArchiveCache.get(String(id));if(!x)return;let modal=$('#rentArchiveDateModal');if(!modal){modal=document.createElement('div');modal.id='rentArchiveDateModal';modal.className='modal';modal.innerHTML='<div class="modal-card"><h3>انتقال فایل به بایگانی</h3><label>تاریخ بایگانی<input id="rentArchiveDate" data-jalali-date readonly placeholder="انتخاب تاریخ شمسی"></label><div class="row-actions"><button type="button" id="rentArchiveConfirm" class="primary">تأیید انتقال</button><button type="button" id="rentArchiveCancel" class="secondary">انصراف</button></div></div>';document.body.appendChild(modal);modal.addEventListener('click',async ev=>{if(ev.target.id==='rentArchiveCancel'||ev.target===modal){modal.classList.add('hidden');return;}if(ev.target.id==='rentArchiveConfirm'){const input=$('#rentArchiveDate');if(!input.value)return bad('تاریخ بایگانی را انتخاب کنید.');let iso;try{iso=jalaliToIso(latinDigits(input.value));}catch(err){return bad('تاریخ انتخاب‌شده معتبر نیست.');}const row=managerArchiveCache.get(String(modal.dataset.archiveId));if(!row)return;const data={...(row.data||{}),archive_date:iso};const {error}=await sb.from('manager_archive_items').update({folder_no:9,data,details:row.details||null}).eq('id',row.id);if(error)return bad(faErr(error));modal.classList.add('hidden');ok('فایل به پوشه بایگانی منتقل شد.');await loadManagerArchive(7);}});}
modal.dataset.archiveId=id;$('#rentArchiveDate').value=jalaliToday();modal.classList.remove('hidden');}

$('#managerArchiveList')?.addEventListener('click',async e=>{
 const card=e.target.closest('[data-archive-card]');
 if(card&&!e.target.closest('button,a,input')){const detail=card.querySelector('.manager-archive-full-details');if(detail){detail.classList.toggle('hidden');card.setAttribute('aria-expanded',String(!detail.classList.contains('hidden')));}return;}
 const edit=e.target.closest('[data-archive-edit]');if(edit){const x=managerArchiveCache.get(String(edit.dataset.archiveEdit));if(!x)return;const f=$('#managerArchiveForm'),d=x.data||{};clearManagerArchiveForm();Object.entries(d).forEach(([k,val])=>{if(f.elements[k]){const field=(MANAGER_FOLDER_FIELDS[Number($('#managerArchiveFolder').value)]||[]).find(z=>z[0]===k);f.elements[k].value=field?.[2]==='date'&&val?isoToJalali(val):field?.[2]==='number'?formatSlashNumber(val):val;}});f.elements.archive_id.value=x.id;const b=f.querySelector('button[type="submit"]');if(b)b.textContent='ذخیره تغییرات';showManagerArchiveForm();return;}
 const del=e.target.closest('[data-archive-delete]');if(!del||!confirm('این پرونده حذف شود؟'))return;const folder=Number($('#managerArchiveFolder').value);const {error}=await sb.from('manager_archive_items').delete().eq('id',del.dataset.archiveDelete);if(error)return bad(faErr(error));await loadManagerArchive(folder);ok('پرونده حذف شد.');
});

async function loadDepositConsultants(){
 if(!admin())return;
 const [activeRes,allRes]=await Promise.all([sb.from('profiles').select('id,full_name').eq('role','agent').eq('is_active',true).order('full_name'),sb.from('profiles').select('id,full_name').eq('role','agent').order('full_name')]);
 if(activeRes.error||allRes.error)return; const makeOptions=rows=>(rows||[]).map(x=>`<option value="${x.id}">${esc(x.full_name)}</option>`).join('');const el=$('#depositConsultant'),edit=$('#depositEditConsultant');if(el)el.innerHTML=makeOptions(activeRes.data);if(edit)edit.innerHTML=makeOptions(allRes.data);
}
async function loadDeposits(){
 if(!admin()||!$('#depositList'))return;
 const {data,error}=await sb.from('consultant_deposits').select('id,consultant_id,amount,deposit_date,memo,status').order('deposit_date',{ascending:false}).limit(100);
 if(error){$('#depositList').innerHTML='<p class="muted">برای فعال شدن این بخش، SQL تکمیلی را اجرا کنید.</p>';return;}
 const ids=[...new Set((data||[]).map(x=>x.consultant_id))];
 const pr=ids.length?await sb.from('profiles').select('id,full_name,phone').in('id',ids):{data:[]}; const names=Object.fromEntries((pr.data||[]).map(x=>[x.id,x.full_name]));
 $('#depositList').innerHTML=(data||[]).map(x=>`<article><b>${esc(names[x.consultant_id]||'مشاور')}</b><small>${formatSlashNumber(x.amount)} تومان · ${esc(isoToJalali(x.deposit_date))} · ${esc(x.memo||'')}</small><small>وضعیت: ${x.status==='approved'?'تأییدشده':x.status==='rejected'?'ردشده':'در انتظار تأیید'}</small><div class="row-actions"><button type="button" class="ok" data-deposit-edit="${x.id}">ویرایش</button><button type="button" class="danger" data-deposit-delete="${x.id}">حذف</button>${x.status==='pending'?`<button class="primary" data-deposit-approve="${x.id}">تأیید واریزی</button><button class="danger" data-deposit-reject="${x.id}">رد</button>`:''}</div></article>`).join('')||'<p class="muted">هنوز واریزی ثبت نشده است.</p>';
}
$('#depositForm')?.addEventListener('submit',async e=>{
 e.preventDefault(); if(!admin())return bad('فقط مدیر مجاز است.');
 const consultant=$('#depositConsultant').value,amount=parseLocalNumber($('#depositAmount').value);let date;try{date=jalaliToIso($('#depositDate').value);}catch(err){return bad(err.message);}
 if(!consultant||!Number.isFinite(amount)||amount<=0)return bad('اطلاعات واریزی کامل نیست.');
 const {error}=await sb.from('consultant_deposits').insert({consultant_id:consultant,amount,deposit_date:date,memo:$('#depositMemo').value.trim(),status:'approved',entered_by:user.id,approved_by:user.id,approved_at:new Date().toISOString()});
 if(error)return bad(faErr(error)); e.currentTarget.reset();ok('درآمد تأییدشده ثبت شد و در رتبه‌بندی محاسبه می‌شود.');await loadDeposits();await runAdminPerformance();await loadAdminHonors();
});
$('#depositList')?.addEventListener('click',async e=>{
 const edit=e.target.closest('[data-deposit-edit]'),del=e.target.closest('[data-deposit-delete]'),a=e.target.closest('[data-deposit-approve]'),r=e.target.closest('[data-deposit-reject]');
 if(edit){await loadDepositConsultants();const {data,error}=await sb.from('consultant_deposits').select('*').eq('id',edit.dataset.depositEdit).single();if(error)return bad(faErr(error));const f=$('#depositEditForm');f.elements.id.value=data.id;f.elements.consultant_id.value=data.consultant_id;f.elements.amount.value=formatSlashNumber(data.amount);f.elements.deposit_date.value=isoToJalali(data.deposit_date);f.elements.memo.value=data.memo||'';$('#depositEditModal').classList.remove('hidden');return;}
 if(del){if(!confirm('این واریزی از سوابق ارزیابی حذف شود؟'))return;const {error}=await sb.from('consultant_deposits').delete().eq('id',del.dataset.depositDelete);if(error)return bad(faErr(error));ok('واریزی حذف شد.');await loadDeposits();await runAdminPerformance();await reports();return;}
 if(!a&&!r)return;const id=a?a.dataset.depositApprove:r.dataset.depositReject,patch=a?{status:'approved',approved_by:user.id,approved_at:new Date().toISOString()}:{status:'rejected',approved_by:user.id,approved_at:new Date().toISOString()};
 const {error}=await sb.from('consultant_deposits').update(patch).eq('id',id);if(error)return bad(faErr(error));ok(a?'واریزی تأیید شد.':'واریزی رد شد.');await loadDeposits();await runAdminPerformance();await reports();
});
$('#depositEditCancel')?.addEventListener('click',()=>$('#depositEditModal').classList.add('hidden'));
$('#depositEditForm')?.addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget;let date;try{date=jalaliToIso(f.elements.deposit_date.value);}catch(err){return bad(err.message);}const {error}=await sb.from('consultant_deposits').update({consultant_id:f.elements.consultant_id.value,amount:parseLocalNumber(f.elements.amount.value),deposit_date:date,memo:f.elements.memo.value.trim()||null}).eq('id',f.elements.id.value);if(error)return bad(faErr(error));$('#depositEditModal').classList.add('hidden');ok('اطلاعات واریزی اصلاح شد.');await loadDeposits();await runAdminPerformance();await reports();});

// اعلان‌ها
// ============================================
let knownNotifIds = null, audioCtx = null;
document.addEventListener('pointerdown',()=>{try{audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();audioCtx.resume();}catch(_){}});
function beep(){if(!audioCtx)return;[0,0.25].forEach(t=>{const o=audioCtx.createOscillator(),g=audioCtx.createGain(),at=audioCtx.currentTime+t;o.frequency.value=880;g.gain.value=0.25;o.connect(g);g.connect(audioCtx.destination);o.start(at);o.stop(at+0.18);});}

async function loadNotifications() {
  loadMyTurn();
  if (!user) return;
  const { data, error } = await sb.from("notifications")
    .select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20);
  if (error) return;
  const fresh = (data || []).some(n => !n.is_read && knownNotifIds && !knownNotifIds.has(n.id));
  knownNotifIds = new Set((data || []).map(n => n.id));
  notifs = data || [];
  renderNotifications();
  if (fresh) beep();
}

function renderNotifications() {
  const unread = notifs.filter(n => !n.is_read).length;
  const badge = $("#notifCount");
  badge.textContent = unread;
  badge.style.display = unread ? "inline-flex" : "none";

  $("#notifPanel").innerHTML = notifs.map(n => `
    <div data-notif="${n.id}" data-notif-request="${esc(n.request_id||'')}" class="${n.is_read ? "" : "unread"}">
      <b>${esc(n.title)}</b>
      <div class="muted" style="font-size:11.5px">${esc(n.body || "")}</div>
      <small class="muted">${formatTimestampJalali(n.created_at)}</small>
      <button type="button" class="notif-delete-btn" data-notif-delete="${n.id}">پاک کردن اعلان</button>
    </div>`).join("") || `<div class="muted" style="padding:8px">اعلانی نیست</div>`;
}

$("#notifBtn").onclick = e => { e.stopPropagation(); $("#notifPanel").classList.toggle("hidden"); };
document.addEventListener("click", e => {
  if (!e.target.closest(".notif-wrap")) $("#notifPanel").classList.add("hidden");
});
$("#notifPanel").onclick = async e => {
  const deleteButton=e.target.closest('[data-notif-delete]');
  if(deleteButton){const {error}=await sb.from('notifications').delete().eq('id',deleteButton.dataset.notifDelete).eq('user_id',user.id);if(error)return bad(faErr(error));await loadNotifications();return;}
  const el = e.target.closest("[data-notif]");
  if (!el) return;
  const {error:readError}=await sb.from("notifications").update({ is_read: true }).eq("id", el.dataset.notif).eq('user_id',user.id);
  if(readError)return bad('اعلان باز شد، اما وضعیت خوانده‌شدن ذخیره نشد: '+faErr(readError));
  const requestId=el.dataset.notifRequest;
  await loadNotifications();
  if(requestId){tab('requests');await requests();const target=document.querySelector(`[data-request-card="${CSS.escape(requestId)}"]`);if(target){target.scrollIntoView({behavior:'smooth',block:'center'});target.classList.add('notification-target');setTimeout(()=>target.classList.remove('notification-target'),2200);}}
};

start();
// ============================================
// بایگانی قراردادهای اجاره
// ============================================
let rentalRows = [];
async function uploadRentalPhotos(contractId,fileList){const files=Array.from(fileList||[]);if(files.length>4)throw new Error('حداکثر چهار عکس برای هر قرارداد مجاز است.');if(files.length){const count=await sb.from('rental_contract_photos').select('id',{count:'exact',head:true}).eq('contract_id',contractId);if(count.error)throw count.error;if((count.count||0)+files.length>4)throw new Error('این قرارداد چهار عکس دارد و امکان افزودن عکس بیشتر نیست.');}for(let i=0;i<files.length;i++){const f=files[i];if(!f.type.startsWith('image/'))throw new Error('فقط فایل تصویری قابل قبول است.');if(f.size>8*1024*1024)throw new Error('حجم هر عکس باید کمتر از ۸ مگابایت باشد.');const ext=(f.name.split('.').pop()||'jpg').replace(/[^a-z0-9]/gi,'').toLowerCase()||'jpg';const path=`rental/${user.id}/${contractId}/${Date.now()}-${i}.${ext}`;const up=await sb.storage.from(PHOTO_BUCKET).upload(path,f,{upsert:false,contentType:f.type});if(up.error)throw up.error;const ins=await sb.from('rental_contract_photos').insert({contract_id:contractId,uploaded_by:user.id,storage_path:path,photo_order:i+1});if(ins.error)throw ins.error;}}
async function rentalPhotoMarkup(id){const {data,error}=await sb.from('rental_contract_photos').select('storage_path,photo_order').eq('contract_id',id).order('photo_order');if(error||!data?.length)return '';const urls=await Promise.all(data.map(x=>signedPhoto(x.storage_path)));return `<div class="property-photos">${urls.filter(Boolean).map((u,i)=>`<a href="${u}" target="_blank" rel="noopener"><img src="${u}" alt="تصویر قرارداد ${i+1}" loading="lazy"></a>`).join('')}</div>`;}
async function rentals() {
  if (!user || !isSoleymani()) return toast('بایگانی اجاره فقط در اختیار سلیمانی است.');
  let q = sb.from('rental_contracts').select('*').order('end_date');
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
    return (!q || hay.includes(q)) && (st === 'all' || (st==='archived'?!!r.archived_at:!r.archived_at&&r.status===st));
  });
  $('#rentalList').innerHTML = rows.map(r => {
    const end = new Date(r.end_date + 'T00:00:00');
    const days = Math.ceil((end - today)/86400000);
    const followUp = new Date(r.start_date + 'T00:00:00'); followUp.setMonth(followUp.getMonth()+11);
    const followDays = Math.ceil((followUp - today)/86400000);
    const followIso = `${followUp.getFullYear()}-${String(followUp.getMonth()+1).padStart(2,'0')}-${String(followUp.getDate()).padStart(2,'0')}`;
    const label = r.status !== 'active' ? (r.status === 'ended' ? 'پایان‌یافته' : 'لغوشده') : (days < 0 ? 'سررسید گذشته' : days <= 30 ? `نزدیک سررسید · ${days} روز` : `فعال · ${days} روز مانده`);
    return `<article data-rental-card="${r.id}"><b>${esc(r.property_title)}</b><span class="badge ${r.status === 'active' && days <= 30 ? 'off' : 'won'}">${label}</span>
      <small>مستأجر: ${esc(r.tenant_name)}${r.tenant_phone?' · تلفن: '+tel(r.tenant_phone):''} · موجر: ${esc(r.landlord_name || '—')}${r.landlord_phone?' · تلفن: '+tel(r.landlord_phone):''}</small>
      <small>رهن: ${formatSlashNumber(r.deposit_amount||0)} · اجاره: ${formatSlashNumber(r.monthly_rent||0)}</small>
      <small>شروع: ${isoToJalali(r.start_date)} · پایان: ${isoToJalali(r.end_date)}</small>
      <small class="${followDays<=0?'error-text':'muted'}">پیگیری ۱۱ ماهه: ${isoToJalali(followIso)} · ${followDays<=0?'موعد پیگیری رسیده':`${followDays} روز مانده`}</small>
      ${r.property_address ? `<small>آدرس: ${esc(r.property_address)}</small>` : ''}
      <div data-rental-photos="${r.id}"></div>${isSoleymani() ? `<div class="row-actions"><button data-rental-edit="${r.id}" class="ok">ویرایش</button><button data-rental-archive="${r.id}" class="ghost-btn-dark">${r.archived_at?'خروج از بایگانی':'بایگانی دستی'}</button><button data-rental-end="${r.id}" class="ghost-btn-dark">ثبت پایان قرارداد</button><button data-rental-del="${r.id}" class="danger">حذف</button></div>` : ''}
    </article>`;
  }).join('') || '<p class="muted">قراردادی با این مشخصات پیدا نشد.</p>';
  $('#rentalList').querySelectorAll('[data-rental-photos]').forEach(async el=>{el.innerHTML=await rentalPhotoMarkup(el.dataset.rentalPhotos);});
}
$('#rentalForm').onsubmit = async e => {
  e.preventDefault();
  if (!isSoleymani()) return bad('ثبت قرارداد فقط برای سلیمانی مجاز است.');
  const f = e.currentTarget;
  let start,end;try{start=jalaliToIso(f.elements.start_date.value);end=jalaliToIso(f.elements.end_date.value);}catch(err){return bad(err.message);}
  if (end < start) return bad('تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.');
  const payload = {
    property_title:v(f,'property_title'), property_address:v(f,'property_address'),
    landlord_name:v(f,'landlord_name'), landlord_phone:v(f,'landlord_phone'), tenant_name:v(f,'tenant_name'),
    tenant_phone:v(f,'tenant_phone'), deposit_amount:parseLocalNumber(v(f,'deposit_amount')||0), monthly_rent:parseLocalNumber(v(f,'monthly_rent')||0),
    start_date:start, end_date:end, notes:v(f,'notes')
  };
  const editingId=f.elements.id.value;let result,contractId=editingId;
  if(editingId)result=await sb.from('rental_contracts').update(payload).eq('id',editingId);
  else {result=await sb.from('rental_contracts').insert({...payload,created_by:user.id}).select('id').single();contractId=result.data?.id;}
  if (result.error) return bad(faErr(result.error));
  try{await uploadRentalPhotos(contractId,f.elements.contract_photos?.files);}catch(err){return bad('قرارداد ذخیره شد اما بارگذاری عکس کامل نشد: '+faErr(err));}
  f.reset();f.elements.id.value='';$('#rentalSubmit').textContent='ثبت قرارداد در بایگانی';$('#rentalCancelEdit').classList.add('hidden');ok(editingId?'قرارداد ویرایش شد.':'قرارداد در بایگانی ثبت شد.'); await rentals();
};
$('#rentalCancelEdit')?.addEventListener('click',()=>{const f=$('#rentalForm');f.reset();f.elements.id.value='';$('#rentalSubmit').textContent='ثبت قرارداد در بایگانی';$('#rentalCancelEdit').classList.add('hidden');});
$('#rentalSearch').addEventListener('input', renderRentals);
$('#rentalStatus').addEventListener('change', renderRentals);
$('#refreshRentals').onclick = rentals;
let rentalLongPressTimer=null;
function showRentalContextMenu(id,x,y){const old=$('#rentalContextMenu');old?.remove();const menu=document.createElement('div');menu.id='rentalContextMenu';menu.className='rental-context-menu';menu.style.left=`${Math.max(8,Math.min(x,window.innerWidth-180))}px`;menu.style.top=`${Math.max(8,Math.min(y,window.innerHeight-80))}px`;menu.innerHTML=`<button type="button" data-rental-menu-archive="${id}">بایگانی / خروج از بایگانی</button>`;document.body.appendChild(menu);}
document.addEventListener('touchstart',e=>{const card=e.target.closest('[data-rental-card]');if(!card||e.target.closest('a,button,input,textarea'))return;const t=e.touches[0];rentalLongPressTimer=setTimeout(()=>showRentalContextMenu(card.dataset.rentalCard,t.clientX,t.clientY),600);},{passive:true});
['touchend','touchmove','touchcancel'].forEach(name=>document.addEventListener(name,()=>{if(rentalLongPressTimer){clearTimeout(rentalLongPressTimer);rentalLongPressTimer=null;}},{passive:true}));
document.addEventListener('contextmenu',e=>{const card=e.target.closest('[data-rental-card]');if(!card)return;e.preventDefault();showRentalContextMenu(card.dataset.rentalCard,e.clientX,e.clientY);});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-rental-menu-archive]');if(!b){if(!e.target.closest('#rentalContextMenu'))$('#rentalContextMenu')?.remove();return;}const id=b.dataset.rentalMenuArchive,row=rentalRows.find(x=>x.id===id);$('#rentalContextMenu')?.remove();if(!row)return;const {error}=await sb.from('rental_contracts').update({archived_at:row.archived_at?null:new Date().toISOString()}).eq('id',id);if(error)return bad(faErr(error));ok(row.archived_at?'قرارداد از بایگانی خارج شد.':'قرارداد بایگانی شد.');await rentals();});
$('#rentalList').onclick = async e => {
  const archive=e.target.closest('[data-rental-archive]');if(archive){const row=rentalRows.find(x=>x.id===archive.dataset.rentalArchive);if(!row)return;const {error}=await sb.from('rental_contracts').update({archived_at:row.archived_at?null:new Date().toISOString()}).eq('id',row.id);if(error)return bad(faErr(error));ok(row.archived_at?'قرارداد از بایگانی خارج شد.':'قرارداد به‌صورت دستی بایگانی شد.');await rentals();return;}
  const edit=e.target.closest('[data-rental-edit]');if(edit){const r=rentalRows.find(x=>x.id===edit.dataset.rentalEdit);if(!r)return;const f=$('#rentalForm');for(const k of ['property_title','property_address','landlord_name','landlord_phone','tenant_name','tenant_phone','deposit_amount','monthly_rent','notes'])f.elements[k].value=['deposit_amount','monthly_rent'].includes(k)?formatSlashNumber(r[k]??''):r[k]??'';f.elements.start_date.value=isoToJalali(r.start_date);f.elements.end_date.value=isoToJalali(r.end_date);f.elements.id.value=r.id;$('#rentalSubmit').textContent='ذخیره تغییرات';$('#rentalCancelEdit').classList.remove('hidden');f.scrollIntoView({behavior:'smooth',block:'start'});return;}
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

// ثبت شماره تماس شخصی توسط هر کاربر
$('#myPhoneForm')?.addEventListener('submit',async e=>{e.preventDefault(); const phone=$('#myPhone').value.trim(); if(phone && !/^[+0-9۰-۹۰-۹\s()-]{7,20}$/.test(phone)) return bad('شماره تلفن معتبر نیست.'); const {error}=await sb.from('profiles').update({phone:phone||null}).eq('id',user.id); if(error)return bad(faErr(error)); profile.phone=phone; if(admin())await loadUsers(); ok('شماره تماس ذخیره شد.'); });


$('#userEditCancel')?.addEventListener('click',()=>$('#userEditModal').classList.add('hidden'));
$('#userEditForm')?.addEventListener('submit',async e=>{e.preventDefault();if(!admin())return bad('دسترسی ندارید.');const f=e.currentTarget,full_name=v(f,'full_name').trim(),phone=v(f,'phone').trim();if(!full_name)return bad('نام و نام خانوادگی را وارد کنید.');const {data:{session}}=await sb.auth.getSession();if(!session?.access_token)return bad('نشست مدیر معتبر نیست؛ دوباره وارد شوید.');const {data,error}=await sb.functions.invoke('admin-create-user',{body:{action:'update',user_id:f.elements.id.value,full_name,phone},headers:{Authorization:`Bearer ${session.access_token}`}});if(error)return bad('ویرایش انجام نشد: '+await functionErrorText(error));if(!data?.success)return bad(data?.error||'ویرایش اطلاعات تأیید نشد.');if(f.elements.id.value===user.id){profile.full_name=full_name;profile.phone=phone;$('#myPhone').value=phone;$('#who').textContent=`${displayName(full_name)} · مدیر اصلی`;}$('#userEditModal').classList.add('hidden');ok('نام و اطلاعات کاربر ذخیره شد.');await loadUsers();});

// فرم افزودن کاربر از طریق Edge Function امن Supabase
async function functionErrorText(error) {
  let message = error?.message || 'خطای نامشخص';
  const response = error?.context;
  if (response && typeof response.clone === 'function') {
    try {
      const body = await response.clone().json();
      message = body?.error || body?.message || message;
    } catch (_) {
      try { const bodyText = await response.clone().text(); if (bodyText) message = bodyText; } catch (_) {}
    }
  }
  return message;
}
$('#adminCreateUserForm').onsubmit = async e => {
  e.preventDefault();
  if (!admin()) return bad('دسترسی ندارید.');
  const f=e.currentTarget, submit=f.querySelector('button[type="submit"],button:not([type])');
  if (v(f,'password').length < 8) return bad('رمز اولیه باید حداقل ۸ کاراکتر باشد.');
  if (submit) submit.disabled = true;
  try {
    const {data:{session}}=await sb.auth.getSession();
    if (!session?.access_token) throw new Error('نشست مدیر معتبر نیست؛ دوباره وارد شوید.');
    const {data,error}=await sb.functions.invoke('admin-create-user', {
      body:{full_name:v(f,'full_name'),email:v(f,'email'),password:v(f,'password')},
      headers:{Authorization:`Bearer ${session.access_token}`}
    });
    if(error) return bad('ایجاد حساب انجام نشد: '+await functionErrorText(error));
    f.reset();
    ok(data?.message || 'حساب مشاور ایجاد شد و در انتظار فعال‌سازی است.');
    await loadUsers();
  } catch (error) {
    bad('ایجاد حساب انجام نشد: '+(error?.message || 'خطای نامشخص'));
  } finally { if (submit) submit.disabled = false; }
};

// نمایش/مخفی‌سازی ماشین‌حساب سه‌منظوره در سربرگ بانک فایل مشاوران
(function initAgentCalculatorPanel(){
 const btn=$('#agentCalculatorToggle'),panel=$('#agentCalculatorPanel');
 if(!btn||!panel)return;
 document.body.appendChild(panel);
 const close=document.createElement('button');
 close.type='button';close.className='secondary manager-calculator-close';close.textContent='بستن ماشین‌حساب';
 panel.prepend(close);
 const setOpen=open=>{panel.classList.toggle('hidden',!open);btn.setAttribute('aria-expanded',String(open));document.body.classList.toggle('manager-calculator-open',open);if(open)panel.scrollTop=0;};
 btn.addEventListener('click',()=>setOpen(true));
 close.addEventListener('click',()=>setOpen(false));
 panel.addEventListener('click',e=>{if(e.target.closest('[data-calc-action="apply"]'))setOpen(false);});
})();
// ماشین‌حساب مدیریت به‌صورت پنجره مستقل روی صفحه باز می‌شود تا زیر پنل‌ها یا محدوده‌های اسکرول پنهان نماند.
(function initManagerCalculatorPanel(){
 const btn=document.getElementById('managerCalculatorToggle');
 const panel=document.getElementById('managerCalculatorPanel');
 const close=document.getElementById('managerCalculatorClose');
 if(!btn||!panel)return;
 // پنل به body منتقل می‌شود تا استایل بخش‌های والد باعث سفید شدن آن در موبایل نشود.
 document.body.appendChild(panel);
 const setOpen=open=>{
   panel.classList.toggle('hidden',!open);
   panel.hidden=!open;
   panel.setAttribute('aria-hidden',String(!open));
   btn.setAttribute('aria-expanded',String(open));
   btn.textContent=open?'ماشین‌حساب مدیریت باز است':'ماشین‌حساب سه‌منظوره مدیریت';
   document.body.classList.toggle('manager-calculator-open',open);
   if(open){
     panel.querySelectorAll('[data-calculator]').forEach(box=>box.dispatchEvent(new Event('change',{bubbles:true})));
     close?.focus({preventScroll:true});
   }else btn.focus({preventScroll:true});
 };
 btn.addEventListener('click',e=>{e.preventDefault();setOpen(panel.hidden||panel.classList.contains('hidden'));});
 close?.addEventListener('click',()=>setOpen(false));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)setOpen(false);});
})();

// فیلدهای رهن و اجاره فقط در معامله رهن و اجاره نمایش داده شوند.
function syncPropertyRentFields(form){if(!form)return;const isRent=form.querySelector('[name="deal_group"]')?.value==='رهن و اجاره';form.querySelectorAll('[data-rent-only-field]').forEach(label=>{label.classList.toggle('hidden',!isRent);label.hidden=!isRent;});const price=form.querySelector('[name="price_text"]');if(price){const l=price.closest('label');l.classList.toggle('hidden',isRent);l.hidden=isRent;if(isRent)price.value='';}}
['#fileForm','#propertyEditForm'].forEach(selector=>{const form=document.querySelector(selector);if(!form)return;syncPropertyRentFields(form);form.querySelector('[name="deal_group"]')?.addEventListener('change',()=>syncPropertyRentFields(form));});
document.addEventListener('change',e=>{if(e.target.matches('#fileForm [name="deal_group"],#propertyEditForm [name="deal_group"]'))syncPropertyRentFields(e.target.form);});

// اتصال تب جدید به ناوبری اصلی
const originalTab = tab;
tab = function(name) { if(name === 'rentals' && !admin()) return toast('این بخش فقط برای مدیر است.'); originalTab(name); };


// ماشین‌حساب ساده چهارعمل اصلی، مستقل از محاسبه‌گرهای ملکی
(function initSimpleCalculator(){
 const toggle=$('#simpleCalculatorToggle'),panel=$('#simpleCalculatorPanel'),display=$('#simpleCalcDisplay');
 if(!toggle||!panel||!display)return;
 let current='0',stored=null,operator=null,replace=false;
 const fmt=x=>{if(!Number.isFinite(x))return 'خطا';const t=String(Number(x.toPrecision(12)));return t.length>18?Number(x.toPrecision(8)).toLocaleString('en-US'):t;};
 const paint=()=>{display.textContent=persianDigits(current.replace('.', '٫'));};
 const reset=()=>{current='0';stored=null;operator=null;replace=false;paint();};
 const calculate=()=>{if(stored===null||!operator)return;const a=stored,b=Number(current);let r=operator==='+'?a+b:operator==='-'?a-b:operator==='*'?a*b:b===0?NaN:a/b;current=fmt(r);stored=null;operator=null;replace=true;};
 toggle.addEventListener('click',()=>{panel.classList.toggle('hidden');const open=!panel.classList.contains('hidden');toggle.setAttribute('aria-expanded',String(open));if(open)panel.scrollIntoView({behavior:'smooth',block:'nearest'});});
 panel.addEventListener('click',e=>{const b=e.target.closest('[data-simple-calc]');if(!b)return;const action=b.dataset.simpleCalc,value=b.dataset.value;
  if(action==='clear')reset();
  else if(action==='digit'){if(current==='خطا'||replace){current=value;replace=false;}else if(current==='0')current=value;else if(current.replace('-','').length<16)current+=value;paint();}
  else if(action==='dot'){if(replace){current='0.';replace=false;}else if(!current.includes('.'))current+='.';paint();}
  else if(action==='sign'){if(current!=='0'&&current!=='خطا')current=current.startsWith('-')?current.slice(1):'-'+current;paint();}
  else if(action==='back'){current=current.length>1?current.slice(0,-1):'0';if(current==='-')current='0';paint();}
  else if(action==='op'){if(current==='خطا')return;if(stored!==null&&operator&&!replace)calculate();stored=Number(current);operator=value;replace=true;paint();}
  else if(action==='equals'){if(operator)calculate();else paint();}
 });
 paint();
})();

// ماشین‌حساب‌های مستقل: قیمت متری، تبدیل رهن/اجاره و برآورد ارزش واحد
(function initPropertyCalculators(){
  const num = value => { const s=String(value??'').replace(/[٫]/g,'.').replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^0-9.\-]/g,''); return Number(s)||0; };
  const money = n => Number.isFinite(n) ? Math.round(n).toLocaleString('fa-IR')+' تومان' : '—';
  const decimal = n => Number.isFinite(n) ? n.toLocaleString('fa-IR',{maximumFractionDigits:2}) : '—';
  const adjust = box => {
    const get=k=>num(box.querySelector(`[data-calc="${k}"]`)?.value), has=k=>box.querySelector(`[data-calc="${k}"]`)?.checked!==false;
    const age=Math.max(.5,1-get('age')*Math.max(0,get('depreciation'))/100);
    const floor=Math.max(.5,1-(has('elevator')?0:Math.max(0,get('floorno'))*5/100));
    const amen=Math.max(.5,1+(get('amenities')-(has('parking')?0:10)-(has('storage')?0:2))/100);
    return {age,floor,amen,price:get('base')*age*floor*amen};
  };
  function update(box){
    const get=k=>num(box.querySelector(`[data-calc="${k}"]`)?.value);
    const rate=box.querySelector('[data-result="rate"]');
    const total=get('total'), area=get('area');
    if(rate)rate.textContent='قیمت هر متر: '+(total>0&&area>0?money(total/area):'—');
    const rr=box.querySelector('[data-result="rent"]');
    const dep=get('deposit'), rent=get('rent'), factor=get('factor');
    if(rr){const equivalentRent=rent+(dep/1000000)*factor;const fullDeposit=factor>0?dep+(rent*1000000/factor):NaN;rr.innerHTML='اجاره معادل با احتساب رهن: '+(dep||rent?money(equivalentRent):'—')+'<br>رهن کامل معادل: '+(Number.isFinite(fullDeposit)&&(dep||rent)?money(fullDeposit):'—');}
    const vr=box.querySelector('[data-result="valuation"]');
    const base=get('base'), unitArea=get('unitarea');
    const {age:ageFactor,floor:floorFactor,amen:amenitiesFactor,price:adjusted}=adjust(box);
    const value=adjusted*unitArea;
    if(vr)vr.innerHTML='ضریب سن بنا: '+decimal(ageFactor)+' · ضریب طبقه: '+decimal(floorFactor)+' · ضریب امکانات: '+decimal(amenitiesFactor)+'<br>قیمت تعدیل‌شده هر متر: '+(base>0?money(adjusted):'—')+'<br>ارزش تخمینی کل: '+(base>0&&unitArea>0?money(value):'—');
  }
  document.addEventListener('input',e=>{const box=e.target.closest('[data-calculator]');if(box)update(box);});
  document.addEventListener('change',e=>{const box=e.target.closest('[data-calculator]');if(box)update(box);});
  document.querySelectorAll('[data-calculator]').forEach(update);
  document.addEventListener('click',e=>{
   const btn=e.target.closest('[data-calc-action="apply"]');if(!btn)return;
   const box=btn.closest('[data-calculator]');if(!box)return;
   const get=k=>num(box.querySelector(`[data-calc="${k}"]`)?.value);
   const base=get('base'),area=get('unitarea');
   if(!(base>0&&area>0))return bad('قیمت پایه نوساز و متراژ را وارد کنید.');
   const adjusted=adjust(box).price;
   const priceText='برآورد '+Math.round(adjusted*area).toLocaleString('en-US')+' تومان؛ هر متر '+Math.round(adjusted).toLocaleString('en-US')+' تومان';
   let price=null;
   if(box.dataset.calculator==='file') price=$('#fileForm')?.elements?.price_text;
   else {
     const fields=$('#managerArchiveFields');
     price=[...(fields?.querySelectorAll('input,textarea')||[])].find(el=>/قیمت/.test(el.closest('label')?.textContent||el.name||el.id||''));
   }
   if(!price)return bad(box.dataset.calculator==='file'?'فرم ثبت فایل در دسترس نیست.':'در فرم پرونده مدیریت فیلد قیمت با این محاسبه پیدا نشد؛ نتیجه در همین ماشین‌حساب نمایش داده می‌شود.');
   price.value=priceText;price.dispatchEvent(new Event('input',{bubbles:true}));ok('برآورد در فیلد قیمت ثبت شد.');
 });
})();

// ارجاع فایل مدیریت به همه مشاوران یا انتقال به بانک فایل یک مشاور
async function publishArchive(id,consultant){
 const {error}=await sb.rpc('publish_archive_file',{p_archive_id:id,p_consultant:consultant});
 if(error)return bad(faErr(error));
 ok(consultant?'فایل به بانک فایل مشاور منتقل شد.':'فایل برای همه مشاوران ارسال شد.');
}
$('#managerArchiveList')?.addEventListener('click',async e=>{
 const all=e.target.closest('[data-publish-all]');
 if(all){if(confirm('این فایل با شماره مالک برای همه مشاوران نمایش داده شود؟'))await publishArchive(all.dataset.publishAll,null);return;}
 const one=e.target.closest('[data-publish-one]');if(!one)return;
 const {data,error}=await sb.from('profiles').select('id,full_name').in('role',['agent','consultant']).eq('is_active',true).order('full_name');
 if(error)return bad(faErr(error));
 const modal=document.createElement('div');modal.className='modal';
 modal.innerHTML='<div class="modal-card"><h3>انتقال به مشاور</h3><select>'+data.map(p=>`<option value="${esc(p.id)}">${esc(p.full_name)}</option>`).join('')+'</select><div class="row-actions"><button type="button" class="primary" data-ok>انتقال</button><button type="button" class="secondary" data-no>انصراف</button></div></div>';
 document.body.appendChild(modal);
 modal.addEventListener('click',async ev=>{if(ev.target.closest('[data-ok]')){const who=modal.querySelector('select').value;modal.remove();if(who)await publishArchive(one.dataset.publishOne,who);}else if(ev.target.closest('[data-no]'))modal.remove();});
});

// حضور و غیاب و صف پذیرش؛ ثبت عملیات فقط در پنل مدیر داخلی و با زمان سرور انجام می‌شود.
async function loadAttendanceBoard(){
 if(!canManageFiles())return;
 if(!attendancePollTimer) attendancePollTimer=setInterval(()=>{const internalOpen=$('#internalManager')&&!$('#internalManager').classList.contains('hidden');const adminOpen=$('#users')&&!$('#users').classList.contains('hidden')&&$('#adminView-attendance')&&!$('#adminView-attendance').classList.contains('hidden');if(internalOpen||adminOpen)loadAttendanceBoard();},30000);
 const isManagerPanel=internalManager() || (admin() && !$('#internalManager')?.classList.contains('hidden'));
 const summary=$(isManagerPanel?'#internalAttendanceSummary':'#attendanceSummary');
 const board=$(isManagerPanel?'#internalAttendanceBoard':'#attendanceBoard');
 if(!summary||!board)return;
 const day=jalaliToIso(jalaliToday()),monthBounds=jalaliMonthBounds(jalaliMonthToday());
 const [agentsRes,attRes,queueRes,bonusRes]=await Promise.all([
  sb.rpc('get_attendance_roster'),
  sb.from('attendance_records').select('*').gte('attendance_date',monthBounds.start).lte('attendance_date',monthBounds.end),
  sb.from('consultant_queue').select('*').eq('queue_date',day).order('queue_no'),
  admin()?sb.from('attendance_bonuses').select('*').eq('period_start',jalaliMonthBounds(jalaliMonthToday()).start):Promise.resolve({data:[],error:null})
 ]);
 for(const r of [agentsRes,attRes,queueRes,bonusRes])if(r.error){board.innerHTML=`<p class="error">خطا در دریافت اطلاعات: ${esc(faErr(r.error))}</p>`;return bad(faErr(r.error));}
 const agents=agentsRes.data||[],atts=attRes.data||[],queue=queueRes.data||[],bonuses=bonusRes.data||[];
 const tehranMinutes=()=>{const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tehran',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date());return Number(parts.find(x=>x.type==='hour')?.value||0)*60+Number(parts.find(x=>x.type==='minute')?.value||0);};
 const nowMin=tehranMinutes(),todayAtts=atts.filter(x=>x.attendance_date===day);
 const byId=Object.fromEntries(todayAtts.map(x=>[x.consultant_id,x])),qById=Object.fromEntries(queue.map(x=>[x.consultant_id,x])),bById=Object.fromEntries(bonuses.map(x=>[x.consultant_id,x]));
 const minsAt=x=>{if(!x)return 0;const ps=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tehran',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(x));return Number(ps.find(z=>z.type==='hour')?.value||0)*60+Number(ps.find(z=>z.type==='minute')?.value||0);};
 const lateMinutes=x=>Math.max(0,minsAt(x.check_in_at)-(x.is_holiday?660:600));
 const monthLate=atts.filter(x=>x.check_in_at&&lateMinutes(x)>0).length,monthHoliday=atts.filter(x=>x.is_holiday&&x.check_in_at).length;
 const current=queue.find(x=>x.status==='called');
 const orderedAgents=[...agents].sort((a,b)=>{const an=qById[a.id]?.queue_no??Number.MAX_SAFE_INTEGER,bn=qById[b.id]?.queue_no??Number.MAX_SAFE_INTEGER;return an-bn||displayName(a.full_name).localeCompare(displayName(b.full_name),'fa');});
 summary.innerHTML=`<div class="attendance-stat"><b>${agents.length.toLocaleString('fa-IR')}</b><small>افراد در فهرست امروز</small></div><div class="attendance-stat"><b>${todayAtts.filter(x=>x.check_in_at).length.toLocaleString('fa-IR')}</b><small>ورود ثبت‌شده امروز</small></div><div class="attendance-stat"><b>${todayAtts.filter(x=>x.status==='absent').length.toLocaleString('fa-IR')}</b><small>غیبت ثبت‌شده امروز</small></div><div class="attendance-stat"><b>${monthLate.toLocaleString('fa-IR')}</b><small>روزهای تأخیر این ماه</small></div><div class="attendance-stat"><b>${monthHoliday.toLocaleString('fa-IR')}</b><small>حضور تعطیلات این ماه</small></div><div class="attendance-stat"><b>${queue.filter(x=>x.status==='waiting').length.toLocaleString('fa-IR')}</b><small>در انتظار نوبت</small></div><div class="attendance-stat"><b>${current?esc(displayName(agents.find(a=>a.id===current.consultant_id)?.full_name)||'—'):'—'}</b><small>نوبت پذیرش فعلی</small></div>`;
 board.innerHTML=orderedAgents.map(a=>{const at=byId[a.id],q=qById[a.id],b=bById[a.id];const time=x=>x?new Intl.DateTimeFormat('fa-IR',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Tehran'}).format(new Date(x)):'—';const qlabel=!q?'ثبت نشده':q.status==='called'?'نوبت فعلی':q.status==='waiting'?'در انتظار':q.status==='received'?'مشتری تحویل گرفته':q.status==='skipped'?'رد شده':'تمام شده';const start=at?.is_holiday?660:600,end=at?.is_holiday?1080:1200;const late=at?.check_in_at?Math.max(0,minsAt(at.check_in_at)-start):0;const early=at?.check_out_at?Math.max(0,end-minsAt(at.check_out_at)):0;const state=at?.status==='absent'?'غیبت ثبت‌شده':at?.check_in_at?(late?`تأخیر ${late.toLocaleString('fa-IR')} دقیقه`:'به‌موقع'):(nowMin>=start+30?'ورود ثبت نشده':'هنوز وارد نشده');const canOperate=internalManager()||admin();const bonusText=admin()&&b?`<small class="bonus-detail">پاداش ثبت‌شده: ${formatSlashNumber(b.amount)} تومان · دوره: ${esc(isoToJalali(b.period_start))} تا ${esc(isoToJalali(b.period_end))} · ثبت‌کننده: مدیر اصلی · آخرین ثبت: ${b.updated_at?formatDateTimeJalali(b.updated_at):'—'}</small>`:'';return `<article class="attendance-card"><div class="attendance-card-head"><b>${esc(displayName(a.full_name))}</b><span class="attendance-role-tag">${a.role==='admin'?'مدیر اصلی':a.role==='internal_manager'?'مدیر داخلی':'مشاور'}</span></div><small>وضعیت: ${state}${at?.is_holiday?' · روز تعطیل':''}</small><small>ورود: ${time(at?.check_in_at)} · خروج: ${time(at?.check_out_at)}${early?` · خروج زودهنگام ${early.toLocaleString('fa-IR')} دقیقه`:''}</small><small>نوبت: ${q?('#'+q.queue_no.toLocaleString('fa-IR')+' · '+qlabel):'—'}</small>${at?.absence_reason?`<small>علت غیبت: ${esc(at.absence_reason)}</small>`:''}${bonusText}${canOperate?`<div class="row-actions">${!at?.check_in_at&&at?.status!=='absent'?`<button type="button" class="primary" data-att-checkin="${a.id}">ثبت ورود</button><button type="button" class="danger" data-att-absence="${a.id}">ثبت غیبت</button>`:at?.check_in_at&&!at?.check_out_at?`<button type="button" class="secondary" data-att-checkout="${a.id}">ثبت خروج</button>`:at?.status==='absent'?`<span class="muted">غیبت ثبت شده</span>`:'<span class="muted">تردد امروز کامل است</span>'}${q?.status==='called'?`<button type="button" class="ok" data-att-received="${q.id}">تحویل مشتری / نوبت بعدی</button>`:''}</div>`:''}${admin()&&!isManagerPanel&&a.role!=='admin'?`<div class="row-actions"><input data-bonus-amount="${a.id}" inputmode="numeric" placeholder="مبلغ پاداش دستی (تومان)" value="${b?.amount?formatSlashNumber(b.amount):''}"><button type="button" class="secondary" data-bonus-save="${a.id}">${b?'ویرایش پاداش':'ثبت پاداش'}</button>${b?`<button type="button" class="danger" data-bonus-delete="${a.id}">حذف پاداش</button>`:''}</div>`:''}</article>`;}).join('')||'<p class="muted">مشاور فعال برای حضور و صف وجود ندارد.</p>';
 if(admin()) await loadAttendanceRangeReport();
}
async function loadAttendanceRangeReport(){
 if(!admin())return;const host=$('#attendanceRangeReport');if(!host)return;
 const from=$('#attendanceRangeStart')?.value||isoToJalali(jalaliMonthBounds(jalaliMonthToday()).start),to=$('#attendanceRangeEnd')?.value||jalaliToday();let s,e;try{s=jalaliToIso(from);e=jalaliToIso(to);if(e<s)throw new Error('تاریخ پایان قبل از تاریخ شروع است.');}catch(err){host.innerHTML=`<p class="error">${esc(err.message)}</p>`;return;}
 host.innerHTML='<p class="muted">در حال دریافت سوابق...</p>';
 const nextDay=new Date(e+'T00:00:00Z');nextDay.setUTCDate(nextDay.getUTCDate()+1);const nextIso=nextDay.toISOString().slice(0,10);
 const [{data:rows,error}, {data:people,error:pe}, {data:payments,error:be}, {data:queues,error:qe}]=await Promise.all([sb.from('attendance_records').select('*').gte('attendance_date',s).lte('attendance_date',e).order('attendance_date',{ascending:false}),sb.rpc('get_attendance_roster'),sb.from('attendance_bonus_payments').select('*').gte('paid_at',s+'T00:00:00Z').lt('paid_at',nextIso+'T00:00:00Z').order('paid_at',{ascending:false}),sb.from('consultant_queue').select('*').gte('queue_date',s).lte('queue_date',e).order('queue_date',{ascending:false}).order('queue_no')]);
 if(error||pe||be||qe){host.innerHTML=`<p class="error">${esc(faErr(error||pe||be||qe))}</p>`;return;}
 const roster=people||[],data=rows||[];const fmt=x=>x?new Intl.DateTimeFormat('fa-IR',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Tehran'}).format(new Date(x)):'—';
 const cards=roster.map(a=>{const r=data.filter(x=>x.consultant_id===a.id),present=r.filter(x=>x.check_in_at).length,absent=r.filter(x=>x.status==='absent').length,late=r.filter(x=>{if(!x.check_in_at)return false;const ps=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tehran',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(x.check_in_at));const mm=Number(ps.find(z=>z.type==='hour')?.value||0)*60+Number(ps.find(z=>z.type==='minute')?.value||0);return mm>(x.is_holiday?660:600);}).length,early=r.filter(x=>{if(!x.check_out_at)return false;const ps=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tehran',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(x.check_out_at));const mm=Number(ps.find(z=>z.type==='hour')?.value||0)*60+Number(ps.find(z=>z.type==='minute')?.value||0);return mm<(x.is_holiday?1080:1200);}).length,holiday=r.filter(x=>x.is_holiday&&x.check_in_at).length,mins=r.reduce((n,x)=>{if(!x.check_in_at||!x.check_out_at)return n;return n+Math.max(0,(new Date(x.check_out_at)-new Date(x.check_in_at))/60000);},0);const detail=r.map(x=>`<div class="attendance-history-row"><b>${esc(isoToJalali(x.attendance_date))}</b><span>${x.status==='absent'?'غایب':x.is_holiday?'تعطیل':'حاضر'}</span><span>ورود ${fmt(x.check_in_at)} · خروج ${fmt(x.check_out_at)}</span>${x.absence_reason?`<small>${esc(x.absence_reason)}</small>`:''}</div>`).join('');return `<article class="attendance-card"><b>${esc(displayName(a.full_name))}</b><small>حضور: ${present} روز · غیبت: ${absent} روز · تأخیر: ${late} روز · خروج زودهنگام: ${early} روز · تعطیل: ${holiday} روز</small><small>مجموع ساعت ثبت‌شده: ${(mins/60).toFixed(1)} ساعت</small><details><summary>مشاهده ریز ترددها (${r.length})</summary>${detail||'<small>رکوردی ثبت نشده است.</small>'}</details></article>`;}).join('');
 host.innerHTML=`<div class="attendance-history-grid">${cards||'<p class="muted">مشاوری یافت نشد.</p>'}</div>`;const queueHost=$('#attendanceQueueHistory');if(queueHost){const names=Object.fromEntries(roster.map(x=>[x.id,displayName(x.full_name)]));queueHost.innerHTML=(queues||[]).map(x=>`<article class="attendance-card"><b>${esc(names[x.consultant_id]||'مشاور')}</b><small>تاریخ: ${esc(isoToJalali(x.queue_date))} · نوبت: ${Number(x.queue_no).toLocaleString('fa-IR')}</small><small>وضعیت: ${x.status==='called'?'در نوبت':x.status==='waiting'?'در انتظار':x.status==='received'?'مشتری تحویل گرفته':'پایان‌یافته'}</small><small>ثبت: ${esc(formatDateTimeJalali(x.created_at))}${x.received_at?' · تحویل: '+esc(formatDateTimeJalali(x.received_at)):''}</small></article>`).join('')||'<p class="muted">در این بازه نوبتی ثبت نشده است.</p>'; }const bonusHost=$('#attendanceBonusHistory');if(bonusHost){const names=Object.fromEntries(roster.map(x=>[x.id,displayName(x.full_name)]));bonusHost.innerHTML=(payments||[]).map(x=>`<article class="attendance-card"><b>${esc(names[x.consultant_id]||'مشاور')}</b><small>مبلغ پرداختی: ${formatSlashNumber(x.amount)} تومان</small><small>دوره: ${esc(isoToJalali(x.period_start))} تا ${esc(isoToJalali(x.period_end))}</small><small>زمان ثبت: ${esc(formatDateTimeJalali(x.paid_at))} · ثبت‌کننده: مدیر اصلی</small></article>`).join('')||'<p class="muted">در این بازه پرداخت پاداشی ثبت نشده است.</p>'; }
}
function agentsCacheName(id){return document.querySelector(`[data-bonus-save="${id}"]`)?.closest('.attendance-card')?.querySelector('.attendance-card-head b')?.textContent||'مشاور';}
async function handleAttendanceBoardClick(e){
 const ci=e.target.closest('[data-att-checkin]'),co=e.target.closest('[data-att-checkout]'),rc=e.target.closest('[data-att-received]'),ab=e.target.closest('[data-att-absence]'),bs=e.target.closest('[data-bonus-save]');
 if(!internalManager() && !admin())return bad('ثبت عملیات حضور و نوبت فقط در اختیار مدیر داخلی است.');
 if(ci){const holiday=confirm('آیا امروز روز تعطیل است؟\nتأیید = تعطیل | انصراف = روز عادی');const {data,error}=await sb.rpc('record_consultant_checkin',{p_consultant_id:ci.dataset.attCheckin,p_is_holiday:holiday});if(error)return bad(faErr(error));ok(`ورود ثبت شد؛ ساعت سرور ذخیره شد و نوبت ${(data?.queue_no??data?.[0]?.queue_no??'')} به صف اضافه شد.`);await loadAttendanceBoard();return;}
 if(co){const {error}=await sb.rpc('record_consultant_checkout',{p_consultant_id:co.dataset.attCheckout});if(error)return bad(faErr(error));ok('ساعت خروج سرور در سابقه تردد ثبت شد.');await loadAttendanceBoard();return;}
 if(ab){const reason=prompt('علت غیبت را وارد کنید (اختیاری):')||'';const {error}=await sb.rpc('record_consultant_absence',{p_consultant_id:ab.dataset.attAbsence,p_reason:reason});if(error)return bad(faErr(error));ok('غیبت در سابقه حضور و غیاب ثبت شد.');await loadAttendanceBoard();return;}
 if(rc){const {data,error}=await sb.rpc('mark_consultant_received_customer',{p_queue_id:rc.dataset.attReceived});if(error)return bad(faErr(error));ok((data?.next_consultant_name??data?.[0]?.next_consultant_name)?`مشتری تحویل شد؛ نوبت بعدی: ${displayName(data?.next_consultant_name??data?.[0]?.next_consultant_name)}`:'مشتری تحویل شد؛ نفر دیگری در صف نیست.');await loadAttendanceBoard();return;}
 if(bs){if(!admin())return bad('ثبت پاداش فقط برای مدیر اصلی مجاز است.');const input=$(`[data-bonus-amount="${bs.dataset.bonusSave}"]`),amount=parseLocalNumber(input?.value);if(amount<=0)return bad('مبلغ پاداش باید بیشتر از صفر باشد.');const bounds=jalaliMonthBounds(jalaliMonthToday());const {error}=await sb.rpc('set_attendance_bonus',{p_consultant_id:bs.dataset.bonusSave,p_period_start:bounds.start,p_period_end:bounds.end,p_amount:amount});if(error)return bad(faErr(error));ok(`پاداش ${formatSlashNumber(amount)} تومان برای ${displayName(agentsCacheName(bs.dataset.bonusSave))} ثبت و در سابقه پرداخت‌ها ذخیره شد.`);await loadAttendanceBoard();return;}
}
$('#attendanceBoard')?.addEventListener('click',handleAttendanceBoardClick);
$('#internalAttendanceBoard')?.addEventListener('click',handleAttendanceBoardClick);
$('#attendanceRefresh')?.addEventListener('click',async()=>{await loadAttendanceBoard();toast('فهرست تردد به‌روز شد.');});
$('#internalAttendanceRefresh')?.addEventListener('click',async()=>{await loadAttendanceBoard();toast('فهرست تردد به‌روز شد.');});
$('#runAttendanceRangeReport')?.addEventListener('click',loadAttendanceRangeReport);
$('#internalRegisterFile')?.addEventListener('click',async()=>{if(!internalManager())return toast('ثبت فایل از پنل عملیاتی مدیر داخلی انجام می‌شود.');$('#internalFileWorkspace')?.classList.remove('hidden');document.querySelectorAll('#internalManager .admin-view').forEach(x=>x.classList.add('hidden'));await files();setTimeout(()=>{const f=$('#fileForm');f?.scrollIntoView({behavior:'smooth',block:'start'});f?.querySelector('input:not([type=hidden])')?.focus();},100);});
$('#internalOpenFiles')?.addEventListener('click',()=>{if(!internalManager())return toast('این عملیات فقط برای مدیر داخلی است.');$('#internalFileWorkspace')?.classList.add('hidden');adminView('properties');});
$('#internalOpenClients')?.addEventListener('click',()=>tab('clients'));
$('#internalOpenCooperation')?.addEventListener('click',()=>{if(!internalManager())return toast('این عملیات فقط برای مدیر داخلی است.');$('#internalFileWorkspace')?.classList.add('hidden');adminView('cooperation');});

function setupInternalManagerWorkspace(){
 const panel=$('#internalManager'),mount=$('#internalFileWorkspace'),filesSection=$('#files'),views=$('#internalManagerViews');
 if(!panel||!mount||!filesSection||!views)return;
 while(filesSection.firstChild)mount.appendChild(filesSection.firstChild);
 const fileHeading=mount.querySelector('h2');if(fileHeading)fileHeading.textContent='ثبت و مدیریت فایل‌های دفتر';
 ['adminView-properties','adminView-clients','adminView-cooperation'].forEach(id=>{const el=$('#'+id);if(el&&!views.contains(el))views.appendChild(el);});
 $('#adminTab')?.classList.add('hidden');
 document.querySelector('.tabs [data-tab="files"]')?.classList.add('hidden');
 $('#internalRegisterFile')?.classList.remove('hidden');$('#internalOpenFiles')?.classList.remove('hidden');$('#internalOpenClients')?.classList.remove('hidden');$('#internalOpenCooperation')?.classList.remove('hidden');
 const title=$('#adminView-properties h3');if(title)title.textContent='فایل‌های دفتر و مشاوران · مدیریت و ارجاع';
}

const addMonthsShared=(iso,n)=>{if(!iso)return null;const d=new Date(iso+'T12:00:00');if(Number.isNaN(d.getTime()))return null;const day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();d.setDate(Math.min(day,last));return d;};
// هشدار قراردادهای ۱۱ ماهه برای مدیر؛ هر هشدار مستقیماً پرونده را برای اصلاح باز می‌کند.
let rentDueRowsCache = new Map();
async function rentDueAlert(){
 document.querySelectorAll('.rent-due-banner').forEach(el=>el.remove());
 if(!admin())return;
 let rows;try{rows=await fetchAllManagerArchiveRows();}catch(_){return;}
 const limit=Date.now()+30*86400000;
 const due=rows.filter(x=>{if(Number(x.folder_no)!==9)return false;const d=x.data||{};const when=d.reminder_date?new Date(d.reminder_date+'T00:00:00'):addMonthsShared(d.contract_date||d.archive_date,11);return when&&when.getTime()<=limit;});
 if(!due.length)return;
 rentDueRowsCache=new Map(due.map(x=>[String(x.id),x]));
 const n=due.length.toLocaleString('fa-IR');
 document.querySelectorAll('[data-tab="users"],[data-folder-no="9"]').forEach(btn=>{const el=document.createElement('span');el.className='rent-due-banner';el.textContent=n;btn.appendChild(el);});
}
function openRentDueArchiveEdit(id){
 if(!admin())return bad('فقط مدیر اصلی می‌تواند قرارداد را اصلاح کند.');
 const x=rentDueRowsCache.get(String(id));if(!x)return bad('پرونده اخطار پیدا نشد؛ فهرست را به‌روزرسانی کنید.');
 tab('users');document.querySelectorAll('.admin-view').forEach(v=>v.classList.add('hidden'));
 const panel=$('#managerArchivePanel');if(panel)panel.classList.remove('hidden');
 $('#managerArchiveFolder').value='9';$('#managerArchiveTitle').textContent='۸. بایگانی اجاره';
 buildManagerArchiveForm(9);clearManagerArchiveForm();const f=$('#managerArchiveForm'),d=x.data||{};
 Object.entries(d).forEach(([k,val])=>{if(f.elements[k]){const field=(MANAGER_FOLDER_FIELDS[9]||[]).find(z=>z[0]===k);f.elements[k].value=field?.[2]==='date'&&val?isoToJalali(val):field?.[2]==='number'?formatSlashNumber(val):val;}});
 f.elements.archive_id.value=x.id;const submit=f.querySelector('button[type="submit"]');if(submit)submit.textContent='ذخیره اصلاحات قرارداد';showManagerArchiveForm();
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-rent-alert-edit]');if(b)openRentDueArchiveEdit(b.dataset.rentAlertEdit);});

document.addEventListener('click',async e=>{
 const del=e.target.closest('[data-bonus-delete]');if(!del||!admin())return;
 if(!confirm('پاداش این ماه و سابقه آن حذف شود؟'))return;
 const bounds=jalaliMonthBounds(jalaliMonthToday());
 const {error}=await sb.rpc('set_attendance_bonus',{p_consultant_id:del.dataset.bonusDelete,p_period_start:bounds.start,p_period_end:bounds.end,p_amount:0});
 if(error)return bad(faErr(error));
 ok('پاداش حذف شد.');await loadAttendanceBoard();
});

// تابلوی اعلانات عمومی
async function loadBoard(){
 let box=$('#noticeBoard');
 if(!box){box=document.createElement('div');box.id='noticeBoard';box.className='card';$('#dash').prepend(box);}
 const {data,error}=await sb.from('announcements').select('id,body,created_at').order('created_at',{ascending:false}).limit(10);
 if(error){box.remove();return;}
 box.innerHTML='<h3>📌 تابلوی اعلانات</h3>'+(admin()?'<textarea id="noticeText" rows="3" maxlength="1000" placeholder="پیام برای همه مشاوران"></textarea><button type="button" class="primary" data-notice-send>ارسال</button>':'')+(data.length?data.map(x=>`<div class="notice-item"><p>${esc(x.body)}</p><small>${new Date(x.created_at).toLocaleDateString('fa-IR')}</small>${admin()?`<button type="button" class="danger" data-notice-del="${esc(x.id)}">حذف</button>`:''}</div>`).join(''):'<p class="muted">پیامی ثبت نشده است.</p>');
}
document.addEventListener('click',async e=>{
 const send=e.target.closest('[data-notice-send]'),del=e.target.closest('[data-notice-del]');
 if(send){const body=$('#noticeText').value.trim();if(!body)return;send.disabled=true;const {error}=await sb.from('announcements').insert({body});if(error){send.disabled=false;return bad(faErr(error));}ok('پیام ارسال شد.');await loadBoard();}
 else if(del&&confirm('این پیام حذف شود؟')){const {error}=await sb.from('announcements').delete().eq('id',del.dataset.noticeDel);if(error)return bad(faErr(error));await loadBoard();}
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&user&&!$('#noticeText')?.value)loadBoard();});

// فیلدهای رهن و اجاره در درخواست همکاری
function syncCoopFields(){
 const f=$('#requestForm');if(!f)return;const rent=f.elements.deal_group.value==='رهن و اجاره';
 f.querySelectorAll('[data-coop]').forEach(l=>l.classList.toggle('hidden',(l.dataset.coop==='rent')!==rent));
 f.elements.budget.required=!rent;
}
$('#requestForm')?.addEventListener('change',syncCoopFields);
$('#requestForm')?.addEventListener('reset',()=>setTimeout(syncCoopFields));
// اعلام نوبت روی داشبورد مشاور
async function loadMyTurn(){
 if(!user)return;
 const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran'}).format(new Date());
 const {data}=await sb.from('consultant_queue').select('queue_no').eq('consultant_id',user.id).eq('queue_date',day).eq('status','called').limit(1);
 $('#myTurn')?.remove();
 if(!data?.length)return;
 const el=document.createElement('div');el.id='myTurn';el.className='card';el.innerHTML='<b>🔔 نوبت پذیرش مشتری با شماست</b>';$('#dash').prepend(el);
}
// ابزارهای مدیر: پشتیبان دستی و جانشین
const MAIN_ADMIN='fd9b4580-05cf-4a81-b70c-caebd1cb19cc';
async function adminTools(){
 $('#adminTools')?.remove();
 if(!admin())return;
 const box=document.createElement('div');box.id='adminTools';box.className='card';
 box.innerHTML='<h3>💾 پشتیبان‌گیری</h3><button type="button" class="primary" data-backup>دریافت فایل پشتیبان</button>';
 if(user.id===MAIN_ADMIN){
  const {data}=await sb.from('profiles').select('id,full_name,role,deputy_prev_role').eq('is_active',true).neq('id',MAIN_ADMIN).order('full_name');
  if(data)box.innerHTML+='<h3>👤 جانشین مدیر</h3>'+data.map(p=>`<div class="notice-item">${esc(p.full_name)} <button type="button" class="${p.deputy_prev_role?'danger':'secondary'}" data-deputy="${esc(p.id)}" data-on="${p.deputy_prev_role?'':'1'}">${p.deputy_prev_role?'لغو جانشینی':'تعیین جانشین'}</button></div>`).join('');
 }
 $('#users').appendChild(box);
}
async function downloadBackup(){
 const out={created_at:new Date().toISOString()},failed=[];
 for(const t of ['profiles','clients','activity_events','properties','manager_properties','manager_archive_items','rental_contracts','consultant_deposits','consultant_monthly_income','cooperation_requests','cooperation_responses','attendance_records','consultant_queue','attendance_bonuses','attendance_bonus_payments','office_bank_accounts','announcements']){
  const rows=[];
  for(let from=0;;from+=1000){const {data,error}=await sb.from(t).select('*').range(from,from+999);if(error){failed.push(t);break;}rows.push(...data);if(data.length<1000)break;}
  out[t]=rows;
 }
 if(failed.length)return bad('پشتیبان کامل نشد: '+failed.join('، '));
 const url=URL.createObjectURL(new Blob([JSON.stringify(out)],{type:'application/json'}));
 const link=document.createElement('a');link.href=url;link.download='khaneh-sefid-backup.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
 ok('فایل پشتیبان آماده شد.');
}
document.addEventListener('click',async e=>{
 if(e.target.closest('[data-backup]'))return downloadBackup();
 const d=e.target.closest('[data-deputy]');if(!d)return;
 if(d.dataset.on&&!confirm('این کاربر دسترسی مدیر، از جمله حذف اطلاعات، پیدا می‌کند. ادامه می‌دهید؟'))return;
 const {error}=await sb.rpc('set_deputy',{p_user:d.dataset.deputy,p_on:!!d.dataset.on});
 if(error)return bad(faErr(error));
 ok('ثبت شد.');await adminTools();
});
