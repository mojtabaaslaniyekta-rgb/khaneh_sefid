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
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "create");
    const { data: actor, error: actorError } = await adminClient
      .from("profiles").select("role,is_active").eq("id", user.id).single();
    const selfPasswordCompletion = action === "complete_password_change";
    if (actorError || !actor || !actor.is_active || (!selfPasswordCompletion && actor.role !== "admin"))
      return json({ error: selfPasswordCompletion ? "نشست کاربر معتبر نیست." : "فقط مدیر اصلی فعال مجاز به این عملیات است." }, 403);

    if (action === "create") {
      const full_name = String(body.full_name || "").trim();
      const username = String(body.username || "").trim().toLowerCase();
      const password = String(body.password || "");
      if (!full_name || !/^[a-z0-9._-]{3,32}$/.test(username) || password.length < 8)
        return json({ error: "نام، نام کاربری معتبر (۳ تا ۳۲ نویسه انگلیسی) و رمز حداقل ۸ کاراکتری لازم است." }, 400);
      const { data: existing } = await adminClient.from("profiles").select("id").ilike("username", username).maybeSingle();
      if (existing) return json({ error: "این نام کاربری قبلاً استفاده شده است." }, 409);
      const email = `${username}@login.khanehsefid.invalid`;
      const { data, error } = await adminClient.auth.admin.createUser({
        email, password, email_confirm: true, user_metadata: { full_name, username },
      });
      if (error) return json({ error: error.message }, 400);

      const { error: saveError } = await adminClient.from("profiles").upsert({
        id: data.user.id, full_name, username, role: "agent", is_active: false, must_change_password: true,
      }, { onConflict: "id" });
      if (saveError) {
        await adminClient.auth.admin.deleteUser(data.user.id);
        return json({ error: "حساب ساخته شد اما پروفایل ذخیره نشد: " + saveError.message }, 500);
      }
      return json({ success: true, user_id: data.user.id, message: "حساب مشاور ساخته شد؛ پس از فعال‌سازی مدیر می‌تواند وارد شود." });
    }

    if (action === "complete_password_change") {
      const { error } = await adminClient.from("profiles").update({ must_change_password: false }).eq("id", user.id);
      if (error) return json({ error: error.message }, 400);
      return json({ success: true });
    }

    const targetId = String(body.user_id || "").trim();
    if (!targetId || targetId === user.id) return json({ error: "شناسه کاربر معتبر نیست یا عملیات روی حساب خودتان مجاز نیست." }, 400);
    const { data: target, error: targetError } = await adminClient
      .from("profiles").select("id,role,is_active").eq("id", targetId).single();
    if (targetError || !target) return json({ error: "کاربر موردنظر پیدا نشد." }, 404);
    if (target.role === "admin") return json({ error: "تغییر یا حذف حساب مدیر اصلی مجاز نیست." }, 403);

    if (action === "reset_password") {
      const password = String(body.password || "");
      if (password.length < 8) return json({ error: "رمز موقت باید حداقل ۸ کاراکتر باشد." }, 400);
      const { error } = await adminClient.auth.admin.updateUserById(targetId, { password });
      if (error) return json({ error: error.message }, 400);
      const { error: flagError } = await adminClient.from("profiles").update({ must_change_password: true }).eq("id", targetId);
      if (flagError) return json({ error: "رمز تغییر کرد اما ثبت الزام تغییر رمز ناموفق بود: " + flagError.message }, 500);
      return json({ success: true, message: "رمز موقت بازنشانی شد." });
    }

    if (action === "activate" || action === "deactivate") {
      const is_active = action === "activate";
      const { error } = await adminClient.from("profiles").update({ is_active }).eq("id", targetId);
      if (error) return json({ error: error.message }, 400);
      return json({ success: true, is_active, message: is_active ? "حساب فعال شد." : "دسترسی حساب قطع شد." });
    }

    if (action === "update") {
      const full_name = String(body.full_name || "").trim();
      const phone = String(body.phone || "").trim();
      if (!full_name) return json({ error: "نام و نام خانوادگی الزامی است." }, 400);
      const { error: authUpdateError } = await adminClient.auth.admin.updateUserById(targetId, {
        user_metadata: { full_name },
      });
      if (authUpdateError) return json({ error: authUpdateError.message }, 400);
      const { error } = await adminClient.from("profiles").update({ full_name, phone: phone || null }).eq("id", targetId);
      if (error) return json({ error: error.message }, 400);
      return json({ success: true, message: "اطلاعات کاربر به‌روزرسانی شد." });
    }

    if (action === "delete") {
      const { error: deleteError } = await adminClient.auth.admin.deleteUser(targetId);
      if (deleteError) {
        const { error: deactivateError } = await adminClient.from("profiles").update({ is_active: false }).eq("id", targetId);
        if (deactivateError) return json({ error: "حذف و غیرفعال‌سازی انجام نشد: " + deactivateError.message }, 500);
        return json({ success: true, mode: "deactivated", message: "به‌دلیل وجود سوابق وابسته، حساب غیرفعال شد و سوابق حفظ شدند." });
      }
      return json({ success: true, mode: "deleted", message: "حساب حذف شد." });
    }

    return json({ error: "نوع عملیات پشتیبانی نمی‌شود." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "خطای داخلی تابع" }, 500);
  }
});
