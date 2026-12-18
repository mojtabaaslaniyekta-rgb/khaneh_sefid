import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const authHeader = req.headers.get('Authorization') || '';
    const caller = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    const { data: { user }, error: authErr } = await caller.auth.getUser();
    if (authErr || !user) return json({ error: 'احراز هویت نامعتبر است.' }, 401);
    const { data: profile } = await caller.from('profiles').select('role,is_active').eq('id', user.id).single();
    if (profile?.role !== 'admin' || !profile?.is_active) return json({ error: 'فقط مدیر فعال اجازه افزودن کاربر دارد.' }, 403);
    const body = await req.json();
    const full_name = String(body.full_name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!full_name || !email || password.length < 6) return json({ error: 'نام، ایمیل و رمز حداقل ۶ کاراکتری لازم است.' }, 400);
    const adminClient = createClient(url, service, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data, error } = await adminClient.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name } });
    if (error || !data.user) return json({ error: error?.message || 'ساخت حساب ناموفق بود.' }, 400);
    const { error: pErr } = await adminClient.from('profiles').insert({ id: data.user.id, full_name, role: 'agent', is_active: true });
    if (pErr) {
      await adminClient.auth.admin.deleteUser(data.user.id);
      return json({ error: 'حساب ساخته شد اما پروفایل ایجاد نشد: ' + pErr.message }, 500);
    }
    return json({ success: true, user_id: data.user.id });
  } catch (e) { return json({ error: String(e?.message || e) }, 500); }
});
