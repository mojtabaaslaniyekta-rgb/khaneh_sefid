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
    const { data: actor, error: actorError } = await adminClient
      .from("profiles").select("role,is_active").eq("id", user.id).single();
    if (actorError || !actor || actor.role !== "admin" || !actor.is_active)
      return json({ error: "فقط مدیر اصلی فعال مجاز به این عملیات است." }, 403);

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "create");

    if (action === "create") {
      const full_name = String(body.full_name || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      if (!full_name || !email || password.length < 8)
        return json({ error: "نام، ایمیل و رمز حداقل ۸ کاراکتری لازم است." }, 400);

      const { data, error } = await adminClient.auth.admin.createUser({
        email, password, email_confirm: true, user_metadata: { full_name },
      });
      if (error) return json({ error: error.message }, 400);

      const { error: saveError } = await adminClient.from("profiles").upsert({
        id: data.user.id, full_name, role: "agent", is_active: false,
      }, { onConflict: "id" });
      if (saveError) {
        await adminClient.auth.admin.deleteUser(data.user.id);
        return json({ error: "حساب ساخته شد اما پروفایل ذخیره نشد: " + saveError.message }, 500);
      }
      return json({ success: true, user_id: data.user.id, message: "حساب مشاور ساخته شد؛ پس از فعال‌سازی مدیر می‌تواند وارد شود." });
    }

    const targetId = String(body.user_id || "").trim();
    if (!targetId || targetId === user.id) return json({ error: "شناسه کاربر معتبر نیست یا عملیات روی حساب خودتان مجاز نیست." }, 400);
    const { data: target, error: targetError } = await adminClient
      .from("profiles").select("id,role,is_active").eq("id", targetId).single();
    if (targetError || !target) return json({ error: "کاربر موردنظر پیدا نشد." }, 404);
    if (target.role === "admin") return json({ error: "تغییر یا حذف حساب مدیر اصلی مجاز نیست." }, 403);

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
