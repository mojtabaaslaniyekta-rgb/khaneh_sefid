
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!url || !anon || !service) {
    return json({ error: "تنظیمات امن ورود کامل نیست." }, 500);
  }

  try {
    const body = await req.json().catch(() => ({}));
    const username = String(body.username || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!/^[a-z0-9._-]{3,32}$/.test(username) || !password) {
      return json({ error: "نام کاربری یا رمز عبور اشتباه است." }, 401);
    }

    const adminClient = createClient(url, service);

    const { data: profile } = await adminClient
      .from("profiles")
      .select("id,is_active")
      .ilike("username", username)
      .maybeSingle();

    if (!profile || !profile.is_active) {
      return json({ error: "نام کاربری یا رمز عبور اشتباه است." }, 401);
    }

    const { data: authData, error: authLookupError } =
      await adminClient.auth.admin.getUserById(profile.id);

    const email = authData?.user?.email;

    if (authLookupError || !email) {
      return json({ error: "نام کاربری یا رمز عبور اشتباه است." }, 401);
    }

    const tokenResponse = await fetch(
      `${url}/auth/v1/token?grant_type=password`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: anon,
        },
        body: JSON.stringify({ email, password }),
      }
    );

    const tokenBody = await tokenResponse.json().catch(() => ({}));

    if (!tokenResponse.ok) {
      return json({ error: "نام کاربری یا رمز عبور اشتباه است." }, 401);
    }

    return json(tokenBody, 200);
  } catch (_error) {
    return json({ error: "ورود انجام نشد؛ دوباره تلاش کنید." }, 500);
  }
});
