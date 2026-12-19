<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#0f2e26">
<title>املاک خانه سفید</title>
<link rel="manifest" href="manifest.webmanifest">
<link rel="stylesheet" href="style.css">
</head>
<body>

<!-- ===== ورود / ثبت‌نام ===== -->
<div id="login" class="login">
  <div class="login-card">

    <div id="loginBox">
      <div class="brand">
        <div class="brand-mark"><img src="logo-khaneh-sefid.png" alt="لوگوی املاک خانه سفید"></div>
        <h1>املاک خانه سفید</h1>
        <p class="muted">ورود مدیر و مشاوران</p>
      </div>
      <form id="loginForm">
        <label>ایمیل<input id="email" type="email" autocomplete="email" required></label>
        <label>رمز عبور<input id="password" type="password" autocomplete="current-password" required></label>
        <button class="primary">ورود به سامانه</button>
      </form>
      <p id="error" class="error-text"></p>
      <p class="muted" style="text-align:center">
        حساب ندارید؟ <a href="#" id="showSignup" class="link">ثبت‌نام مشاور جدید</a>
      </p>
    </div>

    <div id="signupBox" class="hidden">
      <div class="brand">
        <div class="brand-mark"><img src="logo-khaneh-sefid.png" alt="لوگوی املاک خانه سفید"></div>
        <h1>ثبت‌نام مشاور</h1>
        <p class="muted">پس از ثبت‌نام، مدیر حساب شما را فعال می‌کند</p>
      </div>
      <form id="signupForm">
        <label>نام و نام خانوادگی<input id="suName" required></label>
        <label>ایمیل<input id="suEmail" type="email" autocomplete="email" required></label>
        <label>رمز عبور (حداقل ۶ کاراکتر)<input id="suPass" type="password" minlength="6" required></label>
        <button class="primary">ارسال درخواست عضویت</button>
      </form>
      <p id="signupError" class="error-text"></p>
      <p class="muted" style="text-align:center">
        <a href="#" id="showLogin" class="link">بازگشت به ورود</a>
      </p>
    </div>

  </div>
</div>

<!-- ===== اپلیکیشن ===== -->
<div id="app" class="hidden">

  <header class="topbar">
    <div class="brand-mini"><span class="brand-mark-sm"><img src="logo-khaneh-sefid.png" alt="لوگو"></span><b>املاک خانه سفید</b></div>
    <div class="topbar-actions">
      <span id="who" class="who"></span>
      <div class="notif-wrap">
        <button id="notifBtn" class="icon-btn" aria-label="اعلان‌ها">🔔<span id="notifCount" class="notif-badge">0</span></button>
        <div id="notifPanel" class="notif-panel hidden"></div>
      </div>
      <button id="logout" class="ghost-btn">خروج</button>
    </div>
  </header>

  <nav class="tabs">
    <button data-tab="dash" class="active">داشبورد</button>
    <button data-tab="clients">مشتریان</button>
    <button data-tab="files">بانک فایل</button>
    <button data-tab="requests">درخواست همکاری</button>
    <button data-tab="reports">تابلوی عملکرد مشاوران</button>
    <button data-tab="users" id="adminTab" class="hidden">مدیریت</button>
  </nav>

  <main>

    <section id="dash">
      <div class="dashboard-hero">
        <div><span class="hero-kicker">KHANEH SEFID · OFFICE WORKSPACE</span><h2>دفتر املاک خانه سفید</h2><p>دسترسی سریع به پرونده‌ها، مشتریان و عملکرد دفتر</p></div>
        <div class="hero-emblem"><img src="logo-khaneh-sefid.png" alt="لوگوی املاک خانه سفید"></div>
      </div>
      <div class="workspace-grid" aria-label="میانبر بخش‌های برنامه">
        <button class="workspace-card card-clients" data-shortcut-tab="clients"><span class="workspace-icon">♙</span><b>مشتریان</b><small>ثبت و پیگیری پرونده‌ها</small><span class="workspace-arrow">←</span></button>
        <button class="workspace-card card-files" data-shortcut-tab="files"><span class="workspace-icon">▣</span><b>بانک فایل‌ها</b><small>جستجو و ثبت فایل ملکی</small><span class="workspace-arrow">←</span></button>
        <button class="workspace-card card-coop" data-shortcut-tab="requests"><span class="workspace-icon">⇄</span><b>درخواست همکاری</b><small>همکاری بین مشاوران</small><span class="workspace-arrow">←</span></button>
        <button class="workspace-card card-rank" data-shortcut-tab="reports"><span class="workspace-icon">▥</span><b>تابلوی عملکرد</b><small>رتبه‌بندی ماهانه مشاوران</small><span class="workspace-arrow">←</span></button>
      </div>
      <h3 class="section-caption">خلاصه فعالیت هفتگی</h3>
      <div id="stats" class="cards"></div>
      <section id="officeBankAccounts" class="bank-account-section">
        <h3>اطلاعات واریز به حساب دفتر</h3>
        <p class="muted">شماره کارت و شباهای رسمی دفتر در این قسمت نمایش داده می‌شوند.</p>
        <div class="bank-account-grid">
          <article><b>بانک بلو</b><div class="bank-copy-row"><span class="bank-card-number" id="bankBlueCard"></span><button type="button" class="bank-copy-btn" data-copy-bank="blue-card">کپی کارت</button></div><div class="bank-copy-row"><small id="bankBlueIban"></small><button type="button" class="bank-copy-btn" data-copy-bank="blue-iban">کپی شبا</button></div></article>
          <article><b>بانک ملی</b><div class="bank-copy-row"><span class="bank-card-number" id="bankMelliCard"></span><button type="button" class="bank-copy-btn" data-copy-bank="melli-card">کپی کارت</button></div><div class="bank-copy-row"><small id="bankMelliIban"></small><button type="button" class="bank-copy-btn" data-copy-bank="melli-iban">کپی شبا</button></div></article>
          <article><b>بانک ملت</b><div class="bank-copy-row"><span class="bank-card-number" id="bankMellatCard"></span><button type="button" class="bank-copy-btn" data-copy-bank="mellat-card">کپی کارت</button></div><div class="bank-copy-row"><small id="bankMellatIban"></small><button type="button" class="bank-copy-btn" data-copy-bank="mellat-iban">کپی شبا</button></div></article>
        </div>
      </section>
      <p class="muted">رویدادهای ۷ روز گذشته — اطلاعات هر کاربر بر اساس سطح دسترسی.</p>
    </section>

    <section id="clients" class="hidden">
      <h2>ثبت مشتری</h2>
      <form id="clientForm" class="form">
        <label>نام مشتری<input name="customer_name" required></label>
        <label>شماره تماس<input name="phone" placeholder="۰۹۱۲..."></label>
        <label>منبع<select name="source"><option value="phone">تلفنی</option><option value="walk_in">حضوری</option><option value="referral">معرفی</option></select></label>
        <label>گروه معامله<select name="deal_group"><option>رهن و اجاره</option><option>خرید و فروش</option><option>اداری تجاری</option><option>پیش‌فروش</option></select></label>
        <label>درخواست مشتری<input name="requirement" placeholder="مثلاً ۲ خوابه"></label>
        <label>بودجه / شرایط<input name="budget" placeholder="مثلاً تا ۵ میلیارد"></label>
        <label class="span2">توضیحات<textarea name="notes"></textarea></label>
        <button class="primary span2">ثبت مشتری</button>
      </form>

      <h3>مشتریان</h3>
      <div class="form filter-form">
        <label style="margin:0">جستجو (نام / شماره)<input id="clientSearch"></label>
        <label style="margin:0">گروه معامله<select id="clientDealFilter"><option value="">همه</option><option>رهن و اجاره</option><option>خرید و فروش</option><option>اداری تجاری</option><option>پیش‌فروش</option></select></label>
        <label style="margin:0">وضعیت<select id="clientStatusFilter"><option value="">همه</option><option value="active">در جریان</option><option value="won">قرارداد</option><option value="lost">ریزش</option></select></label>
      </div>
      <div id="clientList" class="list"></div>
    </section>

    <section id="files" class="hidden">
      <h2>بانک فایل‌ها</h2>
      <form id="fileForm" class="form">
        <label>گروه معامله<select name="deal_group"><option>رهن و اجاره</option><option>خرید و فروش</option><option>اداری تجاری</option><option>پیش‌فروش</option></select></label>
        <label>دسته‌بندی<select name="category"><option value="آپارتمان">آپارتمان</option><option value="ویلا">ویلا</option><option value="کلنگی">کلنگی</option><option value="زمین">زمین</option><option value="مغازه">مغازه</option><option value="اداری">اداری</option><option value="سایر">سایر</option></select></label>
        <label>محله / محدوده<input name="area" required></label>
        <label>متراژ<input name="area_m2" type="number"></label>
        <label>قیمت یا شرایط<input name="price_text"></label>
        <label>خواب<input name="bedrooms" type="number"></label>
        <label>طبقه<input name="floor"></label>
        <label class="span2">توضیحات<textarea name="description"></textarea></label>
        <label class="span2">عکس‌های واحد (حداکثر ۴ عکس)<input name="photos" type="file" accept="image/*" multiple></label>
        <button class="primary span2">ثبت فایل</button>
      </form>

      <h3>جستجو و فیلتر</h3>
      <div class="form filter-form">
        <label style="margin:0">جستجو<input id="fileSearch"></label>
        <label style="margin:0">دسته‌بندی<select id="fileCategoryFilter"><option value="">همه</option><option>آپارتمان</option><option>ویلا</option><option>کلنگی</option><option>زمین</option><option>مغازه</option><option>اداری</option><option>سایر</option></select></label>
        <label style="margin:0">گروه معامله<select id="fileDealFilter"><option value="">همه</option><option>رهن و اجاره</option><option>خرید و فروش</option><option>اداری تجاری</option><option>پیش‌فروش</option></select></label>
        <button id="fileSearchClear" type="button" class="ghost-btn-dark">پاک کردن فیلتر</button>
      </div>
      <div id="fileList" class="list"></div>
    </section>

    <section id="requests" class="hidden">
      <h2>درخواست همکاری بین مشاوران</h2>
      <form id="requestForm" class="form">
        <label>کد یا نام داخلی مشتری<input name="customer_ref" placeholder="بدون اطلاعات حساس" required></label>
        <label>گروه معامله<select name="deal_group"><option>رهن و اجاره</option><option>خرید و فروش</option><option>اداری تجاری</option><option>پیش‌فروش</option></select></label>
        <label>محله<input name="area" required></label>
        <label>متراژ<input name="area_m2"></label>
        <label>بودجه / شرایط<input name="budget" required></label>
        <label class="span2">توضیحات<textarea name="details"></textarea></label>
        <button class="primary span2">ارسال درخواست به همه مشاوران</button>
      </form>
      <div id="requestList" class="list"></div>
    </section>

    <section id="reports" class="hidden">
      <h2>تابلوی عملکرد مشاوران</h2>
      <p class="muted">رتبه‌بندی ماهانه بر اساس ترکیبی از درآمد ثبت‌شده، بازدید، نشست و قرارداد است. مبلغ درآمد هیچ فردی در این تابلو نمایش داده نمی‌شود.</p>
      <div class="form filter-form">
        <label style="margin:0">ماه ارزیابی<input id="reportMonth" type="month"></label>
        <span id="reportMonthLabel" class="muted"></span>
        <button id="exportCsv" type="button" class="ghost-btn-dark">دریافت رتبه‌بندی CSV</button>
      </div>
      <h3>تالار افتخار · سه نفر برتر ماه</h3><div id="honorMonthly" class="honor-grid"></div>
      <h3>قهرمان سال</h3><div id="honorYearly" class="honor-grid yearly"></div>
      <div id="reportList" class="list"></div>
    </section>

    <section id="users" class="hidden">
      <h2>مدیریت دفتر</h2>
      <p class="muted">این بخش فقط برای مدیر فعال است.</p>
      <h3>بایگانی اختصاصی مدیر · ۸ زونکن</h3>
      <div class="admin-subnav admin-tile-grid manager-folders" aria-label="زونکن‌های اختصاصی مدیر">
        <button type="button" class="folder-3d" data-folder-view="clients" data-folder-no="1"><span>☎</span><b>۱. دفتر تلفن</b><small>پرونده و اطلاعات مشتریان</small></button>
        <button type="button" class="folder-3d" data-folder-view="properties" data-folder-no="2"><span>▣</span><b>۲. فایل‌های فروش</b><small>واحدهای فروش</small></button>
        <button type="button" class="folder-3d" data-folder-view="properties" data-folder-no="3"><span>⌂</span><b>۳. فایل‌های اجاره</b><small>واحدهای رهن و اجاره</small></button>
        <button type="button" class="folder-3d" data-folder-view="properties" data-folder-no="4"><span>▤</span><b>۴. اداری و تجاری</b><small>فایل‌های اداری و تجاری</small></button>
        <button type="button" class="folder-3d" data-folder-view="properties" data-folder-no="5"><span>▥</span><b>۵. پیش‌فروش</b><small>پروژه‌ها و سازندگان</small></button>
        <button type="button" class="folder-3d" data-folder-view="clients" data-folder-no="6"><span>♙</span><b>۶. متقاضیان خرید</b><small>درخواست‌های خرید</small></button>
        <button type="button" class="folder-3d" data-folder-view="clients" data-folder-no="7"><span>♧</span><b>۷. متقاضیان اجاره</b><small>درخواست‌های اجاره</small></button>
        <button type="button" class="folder-3d" data-folder-view="rentals" data-folder-no="9"><span>▣</span><b>۸. قراردادهای اجاره</b><small>بایگانی و پیگیری ۱۱ ماهه · دسترسی سلیمانی</small></button>
      </div>
      <div id="managerArchivePanel" class="admin-view hidden">
        <h3 id="managerArchiveTitle">زونکن مدیر</h3>
        <p class="muted">این بایگانی مستقل از بانک فایل مشاوران است و فقط مدیر می‌تواند محتوا را ثبت و مشاهده کند.</p>
        <form id="managerArchiveForm" class="form manager-archive-form">
          <input type="hidden" id="managerArchiveFolder" name="folder_no">
          <input type="hidden" name="archive_id">
          <div id="managerArchiveFields" class="manager-archive-fields"></div>
          <label class="span2">توضیحات تکمیلی<textarea name="notes" maxlength="5000" rows="3"></textarea></label>
          <div class="row-actions span2"><button class="primary" type="submit">ثبت پرونده</button><button class="secondary" type="button" id="managerArchiveCancel">پاک‌کردن فرم</button></div>
        </form>
        <label class="manager-archive-search">جست‌وجو در این زونکن<input id="managerArchiveSearch" type="search" placeholder="نام، تلفن، برج، منطقه یا مشخصات پرونده"></label>
        <div id="managerArchiveList" class="list"></div>
      </div>
      <div class="admin-subnav admin-tile-grid">
        <button type="button" data-admin-view="overview" class="active"><span>▦</span><b>خلاصه مدیریت</b><small>نمای کلی دفتر</small></button>
        <button type="button" data-admin-view="properties"><span>▣</span><b>فایل‌های مشاوران</b><small>بررسی فایل‌های ثبت‌شده</small></button>
        <button type="button" data-admin-view="rentals"><span>⌂</span><b>بایگانی اجاره</b><small>پیگیری قراردادها</small></button>
        <button type="button" data-admin-view="clients"><span>♙</span><b>بررسی مشتریان</b><small>پرونده‌های دفتر</small></button>
        <button type="button" data-admin-view="cooperation"><span>⇄</span><b>پیگیری همکاری‌ها</b><small>درخواست‌های بین مشاوران</small></button>
        <button type="button" data-admin-view="performance"><span>▥</span><b>ارزیابی مشاوران</b><small>درآمد و عملکرد محرمانه</small></button>
        <button type="button" data-admin-view="users"><span>♧</span><b>مدیریت کاربران</b><small>عضویت و دسترسی‌ها</small></button>
      </div>
      <div id="adminView-overview" class="admin-view"><div id="adminStats" class="cards"></div><p class="muted">از زیرمنوها برای بررسی فایل‌ها، قراردادها، مشتریان، همکاری‌ها و عملکرد استفاده کن.</p></div>
      <div id="adminView-properties" class="admin-view hidden">
        <h3>فایل‌های ثبت‌شده مشاوران</h3>
        <p class="muted">فایل‌های مشاوران در همین بخش برای بررسی مدیر نمایش داده می‌شوند؛ بانک جداگانه فایل مدیر حذف شده است.</p>
        <div id="adminPropertyList" class="list"></div>
      </div>
      <div id="adminView-rentals" class="admin-view hidden">
        <h3>بایگانی قراردادهای اجاره</h3>
        <p class="muted">ثبت قرارداد، پیگیری تاریخ پایان و دریافت اخطار مدیریتی ۳۰ روز پیش از سررسید.</p>
        <form id="rentalForm" class="form">
          <label>عنوان / مشخصات ملک<input name="property_title" required></label><label>آدرس ملک<input name="property_address"></label>
          <label>نام موجر<input name="landlord_name"></label><label>تلفن موجر<input name="landlord_phone"></label>
          <label>نام مستأجر<input name="tenant_name" required></label><label>تلفن مستأجر<input name="tenant_phone"></label>
          <label>مبلغ رهن (تومان)<input name="deposit_amount" type="number" min="0" value="0"></label><label>اجاره ماهانه (تومان)<input name="monthly_rent" type="number" min="0" value="0"></label>
          <label>تاریخ شروع<input name="start_date" type="date" required></label><label>تاریخ پایان<input name="end_date" type="date" required></label>
          <label class="span2">توضیحات<textarea name="notes"></textarea></label><button class="primary span2">ثبت قرارداد در بایگانی</button>
        </form>
        <div class="form filter-form"><label style="margin:0">جستجو<input id="rentalSearch" placeholder="ملک، موجر یا مستأجر"></label><label style="margin:0">وضعیت<select id="rentalStatus"><option value="active">قراردادهای فعال</option><option value="ended">پایان‌یافته</option><option value="cancelled">لغوشده</option><option value="all">همه</option></select></label><button id="refreshRentals" type="button" class="ghost-btn-dark">به‌روزرسانی</button></div>
        <div id="rentalList" class="list"></div>
      </div>
      <div id="adminView-clients" class="admin-view hidden"><h3>بررسی مشتریان ثبت‌شده</h3><div id="adminClientList" class="list"></div></div>
      <div id="adminView-cooperation" class="admin-view hidden"><h3>پیگیری درخواست‌های همکاری</h3><div id="adminCooperationList" class="list"></div></div>
      <div id="adminView-performance" class="admin-view hidden">
        <h3>ارزیابی و درآمد ماهانه مشاوران</h3>
        <p class="muted">این صفحه فقط برای مدیر است. مبلغ درآمد محرمانه می‌ماند و فقط امتیاز و رتبه بدون مبلغ در تابلوی عمومی نمایش داده می‌شود.</p>
        <div class="form filter-form"><label>از تاریخ<input type="date" id="adminPerformanceStart"></label><label>تا تاریخ<input type="date" id="adminPerformanceEnd"></label><span id="adminPerformanceMonthLabel" class="muted"></span><button type="button" id="runAdminReport" class="primary">به‌روزرسانی</button></div>

        <h3>ثبت و تأیید واریزی واقعی</h3>
        <p class="muted">فقط واریزی‌های تأییدشده در تالار افتخار محاسبه می‌شوند؛ مبالغ برای مشاوران نمایش داده نمی‌شود.</p>
        <form id="depositForm" class="form">
          <label>مشاور<select id="depositConsultant" required></select></label>
          <label>مبلغ واریزی (تومان)<input id="depositAmount" type="number" min="1" required></label>
          <label>تاریخ واریزی<input id="depositDate" type="date" required></label>
          <label>شرح / شماره رسید<input id="depositMemo" maxlength="250"></label>
          <button class="primary span2">ثبت واریزی برای بررسی</button>
        </form>
        <div id="depositList" class="list"></div>
        <h3>گزارش محرمانه مدیریت</h3><div id="adminReportList" class="list"></div>
        <h3>مبالغ واریزی تأییدشده · ماه و سال</h3><div id="adminHonorReport" class="list"></div>
      </div>
      <div id="adminView-users" class="admin-view hidden">
        <h3>افزودن مشاور جدید</h3><form id="adminCreateUserForm" class="form"><label>نام و نام خانوادگی<input name="full_name" required></label><label>ایمیل ورود<input name="email" type="email" required></label><label>رمز اولیه (حداقل ۶ کاراکتر)<input name="password" type="password" minlength="6" required></label><button class="primary span2">ایجاد حساب مشاور</button><p class="muted span2">ایجاد حساب از مسیر امن سرور انجام می‌شود؛ تابع admin-create-user باید در Supabase مستقر شود.</p></form>
        <h3>کاربران</h3><div class="form filter-form"><label style="margin:0">جستجو<input id="userSearch"></label><label style="margin:0">نقش<select id="roleFilter"><option value="">همه</option><option value="admin">مدیر</option><option value="agent">مشاور</option></select></label><button id="refreshUsers" type="button" class="ghost-btn-dark">به‌روزرسانی</button></div><div id="userList" class="list"></div>
      </div>
    </section>

  </main>
</div>

<!-- ===== مودال ارجاع ===== -->
<div id="assignModal" class="modal hidden">
  <div class="modal-card">
    <h3>ارجاع مشتری</h3>
    <p id="assignInfo" class="muted"></p>
    <label>مشاور جدید<select id="assignSelect"></select></label>
    <div class="modal-actions">
      <button id="assignConfirm" class="primary">تایید</button>
      <button id="assignCancel" type="button" class="ghost-btn-dark">انصراف</button>
    </div>
  </div>
</div>

<!-- ===== مودال ثبت نتیجه مرحله ===== -->
<div id="resultModal" class="modal hidden">
  <div class="modal-card">
    <h3 id="rmTitle">ثبت نتیجه</h3>
    <p id="rmInfo" class="muted"></p>
    <form id="resultForm">
      <label>نتیجه این مرحله چه بود؟
        <select id="rmOutcome">
          <option value="success">موفق — رفتن به مرحله بعد</option>
          <option value="failed">ناموفق — ثبت ریزش</option>
        </select>
      </label>
      <div id="rmReasonWrap">
        <label>دلیل ریزش<select id="rmReason"></select></label>
      </div>
      <label>توضیحات<textarea id="rmNotes" placeholder="اختیاری..."></textarea></label>
      <div class="modal-actions">
        <button class="primary">ثبت نتیجه</button>
        <button type="button" id="rmCancel" class="ghost-btn-dark">انصراف</button>
      </div>
    </form>
  </div>
</div>


<!-- ویرایش فایل ملکی -->
<div id="propertyEditModal" class="modal hidden">
  <div class="modal-card">
    <h3>ویرایش فایل ملکی</h3>
    <form id="propertyEditForm" class="form">
      <input type="hidden" name="id">
      <input type="hidden" name="title">
      <label>گروه معامله<select name="deal_group"><option>رهن و اجاره</option><option>خرید و فروش</option><option>اداری تجاری</option><option>پیش‌فروش</option></select></label>
      <label>دسته‌بندی<select name="category"><option>آپارتمان</option><option>ویلا</option><option>کلنگی</option><option>زمین</option><option>مغازه</option><option>اداری</option><option>سایر</option></select></label>
      <label>محله / محدوده<input name="area" required></label>
      <label>متراژ<input name="area_m2" type="number"></label>
      <label>قیمت یا شرایط<input name="price_text"></label>
      <label>تعداد خواب<input name="bedrooms" type="number"></label>
      <label>طبقه<input name="floor"></label>
      <label class="span2">توضیحات<textarea name="description"></textarea></label>
      <div class="modal-actions span2"><button class="primary">ذخیره تغییرات</button><button type="button" id="propertyEditCancel" class="ghost-btn-dark">انصراف</button></div>
    </form>
  </div>
</div>

<!-- ===== مودال لیست (تاریخچه / پاسخ‌ها) ===== -->
<div id="listModal" class="modal hidden">
  <div class="modal-card">
    <h3 id="lmTitle"></h3>
    <div id="lmBody" class="list-modal-body"></div>
    <div class="modal-actions">
      <button type="button" id="lmClose" class="ghost-btn-dark">بستن</button>
    </div>
  </div>
</div>

<div id="toastWrap" class="toast-wrap"></div>

<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
<script src="bank-accounts.js"></script>
<script src="app.js"></script>
<script>if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js');</script>
</body>
</html>
