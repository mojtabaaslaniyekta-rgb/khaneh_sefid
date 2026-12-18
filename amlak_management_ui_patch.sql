-- اجرای این فایل برای نسخه جدید منو، تابلوی عمومی و محرمانگی قراردادها الزامی است.
-- ۱) مشاوران فقط خروجی تجمیعی عملکرد را می‌بینند؛ جزئیات رویدادهای دیگران افشا نمی‌شود.
create or replace function public.get_public_consultant_performance(p_since timestamptz default null)
returns table (
  consultant_id uuid,
  consultant_name text,
  contact_count bigint,
  visit_count bigint,
  meeting_count bigint,
  contract_count bigint
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_active_user() then
    raise exception 'active user required';
  end if;
  return query
  select p.id, p.full_name,
    count(*) filter (where e.event_type = 'contact'),
    count(*) filter (where e.event_type = 'visit'),
    count(*) filter (where e.event_type = 'meeting'),
    count(*) filter (where e.event_type = 'contract')
  from public.profiles p
  left join public.activity_events e
    on e.consultant_id = p.id
   and (p_since is null or e.created_at >= p_since)
  where p.is_active = true and p.role = 'agent'
  group by p.id, p.full_name;
end;
$$;
revoke all on function public.get_public_consultant_performance(timestamptz) from public, anon;
grant execute on function public.get_public_consultant_performance(timestamptz) to authenticated;

-- ۲) بایگانی قراردادهای اجاره فقط برای مدیر قابل مشاهده و مدیریت است.
drop policy if exists rental_select on public.rental_contracts;
create policy rental_select on public.rental_contracts for select to authenticated using (public.is_admin());
drop policy if exists rental_insert on public.rental_contracts;
create policy rental_insert on public.rental_contracts for insert to authenticated with check (public.is_admin());
drop policy if exists rental_update on public.rental_contracts;
create policy rental_update on public.rental_contracts for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists rental_delete on public.rental_contracts;
create policy rental_delete on public.rental_contracts for delete to authenticated using (public.is_admin());
