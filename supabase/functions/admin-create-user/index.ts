// املاک خانه سفید — admin-create-user
// Handles create / update / activate / deactivate / delete without requiring
// a password for any operation other than creating a new account.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply(405, { success: false, error: "Method not allowed" });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return reply(500, { success: false, error: "تنظیمات امن تابع Supabase کامل نیست." });
  }

  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token) return reply(401, { success: false, error: "نشست معتبر نیست؛ دوباره وارد شوید." });

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) {
    return reply(401, { success: false, error: "نشست مدیر معتبر نیست؛ دوباره وارد شوید." });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const callerId = authData.user.id;
  const { data: caller, error: callerError } = await adminClient
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", callerId)
    .maybeSingle();
  if (callerError) return reply(500, { success: false, error: "بررسی دسترسی مدیر انجام نشد." });
  if (!caller || caller.role !== "admin" || caller.is_active !== true) {
    return reply(403, { success: false, error: "فقط مدیر اصلی فعال مجاز به این عملیات است." });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return reply(400, { success: false, error: "درخواست نامعتبر است." });
  }

  const action = typeof body.action === "string" ? body.action : "create";
  const userId = typeof body.user_id === "string" ? body.user_id : "";

  // Existing-account actions are deliberately handled before create validation.
  if (["activate", "deactivate", "update", "delete"].includes(action)) {
    if (!userId) return reply(400, { success: false, error: "شناسه کاربر مشخص نیست." });
    if (userId === callerId) return reply(400, { success: false, error: "این عملیات روی حساب مدیر اصلی مجاز نیست." });

    const { data: target, error: targetError } = await adminClient
      .from("profiles")
      .select("id, role")
      .eq("id", userId)
      .maybeSingle();
    if (targetError) return reply(500, { success: false, error: "اطلاعات کاربر دریافت نشد." });
    if (!target) return reply(404, { success: false, error: "کاربر پیدا نشد." });
    if (target.role === "admin") return reply(403, { success: false, error: "حساب مدیر قابل حذف یا غیرفعال‌سازی نیست." });

    if (action === "activate" || action === "deactivate" || action === "delete") {
      // Delete is a soft-delete: keep auth identity and all linked work history.
      const isActive = action === "activate";
      const { error } = await adminClient.from("profiles").update({ is_active: isActive }).eq("id", userId);
      if (error) return reply(500, { success: false, error: "تغییر وضعیت حساب ذخیره نشد." });
      return reply(200, {
        success: true,
        mode: action === "delete" ? "deactivated" : undefined,
        message: action === "activate" ? "حساب فعال شد." : action === "delete" ? "دسترسی حساب قطع شد و سوابق حفظ شدند." : "دسترسی حساب قطع شد.",
      });
    }

    if (action === "update") {
      const fullName = typeof body.full_name === "string" ? body.full_name.trim() : "";
      const phone = typeof body.phone === "string" ? body.phone.trim() : "";
      if (!fullName) return reply(400, { success: false, error: "نام و نام خانوادگی را وارد کنید." });
      const { error } = await adminClient.from("profiles")
        .update({ full_name: fullName, phone: phone || null })
        .eq("id", userId);
      if (error) return reply(500, { success: false, error: "ویرایش اطلاعات کاربر ذخیره نشد." });
      return reply(200, { success: true, message: "اطلاعات کاربر ویرایش شد." });
    }
  }

  if (action !== "create") {
    return reply(400, { success: false, error: "نوع عملیات پشتیبانی نمی‌شود." });
  }

  const fullName = typeof body.full_name === "string" ? body.full_name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!fullName || !email || password.length < 8) {
    return reply(400, { success: false, error: "نام، ایمیل و رمز حداقل ۸ کاراکتری لازم است." });
  }

  const { data: created, error: createError } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (createError || !created.user) {
    return reply(400, { success: false, error: createError?.message || "ساخت حساب انجام نشد." });
  }

  const { error: profileError } = await adminClient.from("profiles").upsert({
    id: created.user.id,
    full_name: fullName,
    role: "agent",
    is_active: false,
  }, { onConflict: "id" });

  if (profileError) {
    // Roll back the just-created auth user if profile creation failed.
    await adminClient.auth.admin.deleteUser(created.user.id);
    return reply(500, { success: false, error: "پروفایل مشاور ساخته نشد؛ حساب ایجادشده برگشت داده شد." });
  }

  return reply(200, {
    success: true,
    user_id: created.user.id,
    message: "حساب مشاور ایجاد شد و در انتظار فعال‌سازی مدیر است.",
  });
});
