-- Amlak-v2: rental archive + expiry reminders
create table if not exists public.rental_contracts (
 id uuid primary key default gen_random_uuid(),
 created_by uuid not null references auth.users(id) on delete restrict,
 property_title text not null,
 property_address text,
 landlord_name text,
 landlord_phone text,
 tenant_name text not null,
 tenant_phone text,
 deposit_amount numeric(16,0) default 0,
 monthly_rent numeric(16,0) default 0,
 start_date date not null,
 end_date date not null,
 notes text,
 reminder_sent_at timestamptz,
 status text not null default 'active' check(status in ('active','ended','cancelled')),
 created_at timestamptz not null default now(),
 constraint rental_dates_valid check(end_date >= start_date)
);
create index if not exists rental_contracts_end_date_idx on public.rental_contracts(end_date) where status='active';
alter table public.rental_contracts enable row level security;
grant select, insert, update, delete on public.rental_contracts to authenticated;
drop policy if exists rental_select on public.rental_contracts;
create policy rental_select on public.rental_contracts for select to authenticated using (public.is_admin() or created_by=auth.uid());
drop policy if exists rental_insert on public.rental_contracts;
create policy rental_insert on public.rental_contracts for insert to authenticated with check (public.is_active_user() and created_by=auth.uid());
drop policy if exists rental_update on public.rental_contracts;
create policy rental_update on public.rental_contracts for update to authenticated using (public.is_admin() or (public.is_active_user() and created_by=auth.uid())) with check (public.is_admin() or (public.is_active_user() and created_by=auth.uid()));
drop policy if exists rental_delete on public.rental_contracts;
create policy rental_delete on public.rental_contracts for delete to authenticated using (public.is_admin());

create or replace function public.notify_rental_expiries()
returns integer language plpgsql security definer set search_path=public as $$
declare n integer;
begin
  with due as (
    select id, property_title, tenant_name, end_date from public.rental_contracts
    where status='active' and reminder_sent_at is null
      and end_date > current_date and end_date <= (current_date + 30)
  ), ins as (
    insert into public.notifications(user_id,title,body)
    select p.id, 'یادآوری سررسید قرارداد اجاره',
      'قرارداد ملک «'||d.property_title||'» برای مستأجر «'||d.tenant_name||'» در تاریخ '||d.end_date::text||' سررسید می‌شود. کمتر از ۳۰ روز باقی مانده است.'
    from due d cross join public.profiles p where p.role='admin' and p.is_active=true
    returning id
  )
  update public.rental_contracts r set reminder_sent_at=now()
  where r.id in (select id from due);
  get diagnostics n = row_count;
  return n;
end; $$;
revoke all on function public.notify_rental_expiries() from public, anon, authenticated;

-- روزی یک بار بررسی می‌شود؛ در صورت فعال بودن pg_cron در پروژه Supabase.
do $$ begin
  if exists(select 1 from pg_extension where extname='pg_cron') then
    perform cron.unschedule('amlak-rental-expiry-daily')
      where exists(select 1 from cron.job where jobname='amlak-rental-expiry-daily');
    perform cron.schedule('amlak-rental-expiry-daily','5 6 * * *','select public.notify_rental_expiries();');
  end if;
exception when others then
  raise notice 'pg_cron schedule not installed: %', SQLERRM;
end $$;


-- اصلاح دسترسی: بایگانی قراردادهای اجاره فقط برای مدیر قابل مشاهده/ثبت است.
drop policy if exists rental_select on public.rental_contracts;
create policy rental_select on public.rental_contracts for select to authenticated using (public.is_admin());
drop policy if exists rental_insert on public.rental_contracts;
create policy rental_insert on public.rental_contracts for insert to authenticated with check (public.is_admin());
drop policy if exists rental_update on public.rental_contracts;
create policy rental_update on public.rental_contracts for update to authenticated using (public.is_admin()) with check (public.is_admin());
