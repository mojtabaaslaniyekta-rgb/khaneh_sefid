import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const reply = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  try {
    if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

    const url = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    if (!token) return reply({ error: "احراز هویت انجام نشد." }, 401);

    const authClient = createClient(url, anonKey);
    const { data: authData, error: authError } =
      await authClient.auth.getUser(token);

    if (authError || !authData.user) {
      return reply({ error: "نشست کاربر معتبر نیست." }, 401);
    }

    const adminClient = createClient(url, serviceKey);
    const { data: profile, error: profileError } = await adminClient
      .from("profiles")
      .select("role,is_active")
      .eq("id", authData.user.id)
      .single();

    if (profileError || profile?.role !== "admin" || !profile.is_active) {
      return reply({ error: "فقط مدیر فعال مجاز به ایجاد حساب است." }, 403);
    }

    const body = await req.json();
    const full_name = String(body.full_name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!full_name || !email || password.length < 6) {
      return reply({ error: "نام، ایمیل و رمز حداقل ۶ کاراکتری لازم است." }, 400);
    }

    const { data: created, error: createError } =
      await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name },
      });

    if (createError) return reply({ error: createError.message }, 400);

    const { error: saveError } = await adminClient
      .from("profiles")
      .upsert({
        id: created.user.id,
        full_name,
        role: "agent",
        is_active: true,
      }, { onConflict: "id" });

    if (saveError) {
      await adminClient.auth.admin.deleteUser(created.user.id);
      return reply({ error: saveError.message }, 500);
    }

    return reply({ success: true, user_id: created.user.id });
  } catch (error) {
    return reply({
      error: error instanceof Error ? error.message : "خطای سرور",
    }, 500);
  }
});
