import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return json({ error: "تنظیمات امن تابع در Supabase کامل نیست." }, 500);

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const caller = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    const { data: { user }, error: authError } = await caller.auth.getUser();
    if (authError || !user) return json({ error: "نشست ورود معتبر نیست؛ دوباره وارد شوید." }, 401);

    const adminClient = createClient(url, service);
    const { data: callerProfile, error: callerLookupError } = await adminClient
      .from("profiles").select("role,is_active").eq("id", user.id).single();
    if (callerLookupError || !callerProfile || callerProfile.role !== "admin" || !callerProfile.is_active)
      return json({ error: "فقط مدیر اصلی فعال مجاز به این عملیات است." }, 403);

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "create");

    if (action === "deactivate" || action === "activate") {
      const targetId = String(body.user_id || "");
      if (!targetId || targetId === user.id) return json({ error: "تغییر وضعیت حساب خود مدیر مجاز نیست." }, 400);
      const { data: target, error: targetError } = await adminClient
        .from("profiles").select("role").eq("id", targetId).single();
      if (targetError || !target || !["agent", "internal_manager"].includes(target.role))
        return json({ error: "این حساب قابل تغییر وضعیت نیست." }, 404);
      const { error } = await adminClient.from("profiles")
        .update({ is_active: action === "activate" }).eq("id", targetId);
      if (error) return json({ error: "تغییر دسترسی انجام نشد: " + error.message }, 500);
      return json({ success: true, mode: action === "activate" ? "activated" : "deactivated" });
    }

    if (action === "update") {
      const targetId = String(body.user_id || "");
      const full_name = String(body.full_name || "").trim();
      const phone = String(body.phone || "").trim();
      if (!targetId || !full_name)
        return json({ error: "شناسه کاربر و نام معتبر لازم است." }, 400);
      const { data: target, error: targetError } = await adminClient
        .from("profiles").select("role").eq("id", targetId).single();
      if (targetError || !target || !["admin", "agent", "internal_manager"].includes(target.role))
        return json({ error: "این حساب قابل ویرایش نیست." }, 404);
      if (phone && !/^[+0-9۰-۹٠-٩\s()\-]{7,20}$/.test(phone))
        return json({ error: "شماره تماس معتبر نیست." }, 400);
      const { data: updatedProfile, error } = await adminClient.from("profiles")
        .update({ full_name, phone: phone || null }).eq("id", targetId)
        .select("id,full_name,phone").single();
      if (error) return json({ error: "ذخیره اطلاعات انجام نشد: " + error.message }, 500);
      if (!updatedProfile) return json({ error: "پروفایل کاربر پیدا نشد و اطلاعات ذخیره نشد." }, 404);
      return json({ success: true, mode: "updated", phone: updatedProfile.phone, message: "نام و شماره تماس ذخیره شد." });
    }

    if (action === "delete") {
      const targetId = String(body.user_id || "");
      if (!targetId || targetId === user.id) return json({ error: "حذف حساب خود مدیر مجاز نیست." }, 400);
      const { data: target, error: targetError } = await adminClient
        .from("profiles").select("role").eq("id", targetId).single();
      if (targetError || !target || !["agent", "internal_manager"].includes(target.role))
        return json({ error: "این حساب قابل حذف نیست." }, 404);

      // Preserve audit history. If any business record refers to this account,
      // deactivate it instead of deleting the Auth user and breaking references.
      const references: Array<[string, string]> = [
        ["clients", "consultant_id"], ["activity_events", "consultant_id"], ["notifications", "user_id"],
        ["properties", "owner_consultant_id"], ["cooperation_requests", "requester_id"],
        ["cooperation_responses", "consultant_id"], ["consultant_deposits", "consultant_id"],
        ["consultant_deposits", "entered_by"], ["consultant_deposits", "approved_by"],
        ["manager_archive_items", "created_by"], ["manager_properties", "created_by"],
        ["property_photos", "uploaded_by"], ["manager_archive_photos", "uploaded_by"],
        ["rental_contracts", "created_by"], ["rental_contract_photos", "uploaded_by"],
      ];
      let hasHistory = false;
      for (const [table, column] of references) {
        const { count, error } = await adminClient.from(table).select("id", { count: "exact", head: true }).eq(column, targetId);
        if (error) return json({ error: `بررسی سوابق ${table} ناموفق بود؛ برای جلوگیری از حذف اشتباه، عملیات متوقف شد: ${error.message}` }, 500);
        if ((count || 0) > 0) { hasHistory = true; break; }
      }
      if (hasHistory) {
        const { error } = await adminClient.from("profiles").update({ is_active: false }).eq("id", targetId);
        if (error) return json({ error: "غیرفعال‌سازی حساب انجام نشد: " + error.message }, 500);
        return json({ success: true, mode: "deactivated", message: "به‌دلیل وجود سوابق، حساب غیرفعال شد و اطلاعات حفظ شدند." });
      }
      const { error } = await adminClient.auth.admin.deleteUser(targetId);
      if (error) return json({ error: "حذف حساب انجام نشد: " + error.message }, 500);
      return json({ success: true, mode: "deleted", message: "حساب بدون سابقه حذف شد." });
    }

    // Create is the only action allowed to enter the account-creation path.
    if (action !== "create") return json({ error: "نوع عملیات نامعتبر است." }, 400);

    const full_name = String(body.full_name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!full_name || !email || password.length < 8)
      return json({ error: "نام، ایمیل و رمز حداقل ۸ کاراکتری لازم است." }, 400);

    // اگر این ایمیل قبلاً متعلق به مشاور غیرفعال بوده، همان حساب را برگردان؛
    // از ساخت حساب تکراری و جدا شدن سوابق جلوگیری می‌شود.
    let existingAuthUser: any = null;
    for (let page = 1; page <= 10 && !existingAuthUser; page++) {
      const listed = await adminClient.auth.admin.listUsers({ page, perPage: 1000 });
      if (listed.error) return json({ error: "بررسی حساب قبلی ناموفق بود: " + listed.error.message }, 500);
      existingAuthUser = (listed.data.users || []).find((u) => (u.email || "").toLowerCase() === email) || null;
      if ((listed.data.users || []).length < 1000) break;
    }
    if (existingAuthUser) {
      const { data: oldProfile, error: oldProfileError } = await adminClient
        .from("profiles").select("id,role,is_active").eq("id", existingAuthUser.id).maybeSingle();
      if (oldProfileError) return json({ error: "خواندن سوابق حساب قبلی ناموفق بود: " + oldProfileError.message }, 500);
      if (oldProfile && oldProfile.role !== "agent")
        return json({ error: "این ایمیل قبلاً برای حسابی غیر از مشاور ثبت شده و قابل استفاده مجدد نیست." }, 409);
      const passwordUpdate = await adminClient.auth.admin.updateUserById(existingAuthUser.id, {
        password, user_metadata: { ...(existingAuthUser.user_metadata || {}), full_name },
      });
      if (passwordUpdate.error) return json({ error: "به‌روزرسانی حساب قبلی ناموفق بود: " + passwordUpdate.error.message }, 400);
      const { error: profileUpdateError } = await adminClient.from("profiles").upsert({
        id: existingAuthUser.id, full_name, role: "agent", is_active: true,
      }, { onConflict: "id" });
      if (profileUpdateError) return json({ error: "حساب قبلی پیدا شد اما فعال‌سازی پروفایل ناموفق بود: " + profileUpdateError.message }, 500);
      return json({ success: true, user_id: existingAuthUser.id, mode: "reactivated", message: "حساب قبلی مشاور دوباره فعال شد؛ سوابق قبلی او حفظ شده‌اند." });
    }

    const { data, error } = await adminClient.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { full_name },
    });
    if (error) return json({ error: error.message }, 400);

    const { error: saveError } = await adminClient.from("profiles").upsert({
      id: data.user.id, full_name, role: "agent", is_active: false,
    }, { onConflict: "id" });
    if (saveError) {
      await adminClient.auth.admin.deleteUser(data.user.id);
      return json({ error: "حساب احراز هویت ساخته شد اما پروفایل ذخیره نشد: " + saveError.message }, 500);
    }
    return json({ success: true, user_id: data.user.id, message: "حساب مشاور ساخته شد؛ پس از فعال‌سازی مدیر می‌تواند وارد شود." });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "خطای داخلی تابع" }, 500);
  }
});
