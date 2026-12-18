-- 13 independent manager archive folders (text records; separate from property listings).
create table if not exists public.manager_archive_items (
 id uuid primary key default gen_random_uuid(),
 folder_no smallint not null check(folder_no between 1 and 13),
 title text not null,
 reference_no text,
 details text,
 created_by uuid not null references public.profiles(id),
 created_at timestamptz not null default now()
);
alter table public.manager_archive_items enable row level security;
revoke all on public.manager_archive_items from anon,authenticated;
grant select,insert,delete on public.manager_archive_items to authenticated;
drop policy if exists manager_archive_admin_all on public.manager_archive_items;
create policy manager_archive_admin_all on public.manager_archive_items for all to authenticated using(public.is_admin()) with check(public.is_admin());
create index if not exists manager_archive_folder_idx on public.manager_archive_items(folder_no,created_at desc);

-- خانه سفید: ثبت و تأیید واریزی‌های واقعی و مبنای تالار افتخار
-- پس از بارگذاری نسخه جدید، این فایل را یک‌بار در Supabase SQL Editor اجرا کنید.
create table if not exists public.consultant_deposits (
 id uuid primary key default gen_random_uuid(),
 consultant_id uuid not null references public.profiles(id) on delete restrict,
 amount numeric(18,0) not null check(amount>0),
 deposit_date date not null default current_date,
 memo text,
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 entered_by uuid not null references public.profiles(id),
 approved_by uuid references public.profiles(id),
 approved_at timestamptz,
 created_at timestamptz not null default now()
);
alter table public.consultant_deposits enable row level security;
revoke all on public.consultant_deposits from anon,authenticated;
grant select,insert,update on public.consultant_deposits to authenticated;
drop policy if exists consultant_deposits_admin on public.consultant_deposits;
create policy consultant_deposits_admin on public.consultant_deposits for all to authenticated using(public.is_admin()) with check(public.is_admin());
create index if not exists consultant_deposits_date_status_idx on public.consultant_deposits(deposit_date,status);

-- Public leaderboard: rank numbers only; no amount is exposed.
create or replace function public.get_consultant_honors()
returns table(consultant_id uuid,consultant_name text,monthly_rank bigint,yearly_rank bigint)
language sql stable security definer set search_path=public as $$
 with sums as (
  select p.id,p.full_name,
   coalesce(sum(d.amount) filter(where d.status='approved' and d.deposit_date>=date_trunc('month',current_date)::date and d.deposit_date<current_date+1),0) as m,
   coalesce(sum(d.amount) filter(where d.status='approved' and d.deposit_date>=date_trunc('year',current_date)::date and d.deposit_date<current_date+1),0) as y
  from public.profiles p left join public.consultant_deposits d on d.consultant_id=p.id
  where p.role='agent' and p.is_active=true group by p.id,p.full_name
 )
 select id,full_name,case when m>0 then dense_rank() over(order by m desc) else null end,case when y>0 then dense_rank() over(order by y desc) else null end from sums order by y desc,m desc,full_name;
$$;
revoke all on function public.get_consultant_honors() from public,anon;
grant execute on function public.get_consultant_honors() to authenticated;

-- Manager-only report includes deposit totals and event counts.
create or replace function public.get_admin_consultant_honors()
returns table(consultant_id uuid,consultant_name text,monthly_total numeric,yearly_total numeric,visit_count bigint,meeting_count bigint,monthly_rank bigint,yearly_rank bigint)
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception 'admin only'; end if;
 return query with sums as (
  select p.id,p.full_name,
   coalesce(sum(d.amount) filter(where d.status='approved' and d.deposit_date>=date_trunc('month',current_date)::date and d.deposit_date<current_date+1),0)::numeric m,
   coalesce(sum(d.amount) filter(where d.status='approved' and d.deposit_date>=date_trunc('year',current_date)::date and d.deposit_date<current_date+1),0)::numeric y
  from public.profiles p left join public.consultant_deposits d on d.consultant_id=p.id
  where p.role='agent' and p.is_active=true group by p.id,p.full_name
 ), ev as (select consultant_id,count(*) filter(where event_type='visit') visits,count(*) filter(where event_type='meeting') meetings from public.activity_events where created_at>=date_trunc('year',current_date) group by consultant_id)
 select s.id,s.full_name,s.m,s.y,coalesce(ev.visits,0),coalesce(ev.meetings,0),
  case when s.m>0 then dense_rank() over(order by s.m desc) else null end,
  case when s.y>0 then dense_rank() over(order by s.y desc) else null end
 from sums s left join ev on ev.consultant_id=s.id order by s.y desc,s.m desc,s.full_name;
end; $$;
revoke all on function public.get_admin_consultant_honors() from public,anon;
grant execute on function public.get_admin_consultant_honors() to authenticated;

-- Replace the old manual-income score: the public ranking is now based on approved deposits.
create or replace function public.get_public_consultant_performance(p_month date default date_trunc('month', current_date)::date)
returns table(consultant_id uuid,consultant_name text,contact_count bigint,visit_count bigint,meeting_count bigint,contract_count bigint,score numeric,rank_no bigint)
language sql stable security definer set search_path=public as $$
 with bounds as (
  select date_trunc('month',coalesce(p_month,current_date)::timestamp)::date s,
         (date_trunc('month',coalesce(p_month,current_date)::timestamp)+interval '1 month')::date e
 ), ev as (
  select consultant_id,count(*) filter(where event_type='contact') contacts,
   count(*) filter(where event_type='visit') visits,count(*) filter(where event_type='meeting') meetings,
   count(*) filter(where event_type='contract') contracts
  from public.activity_events,bounds b where created_at>=b.s and created_at<b.e group by consultant_id
 ), dep as (
  select consultant_id,coalesce(sum(amount),0)::numeric deposits from public.consultant_deposits,bounds b
  where status='approved' and deposit_date>=b.s and deposit_date<b.e group by consultant_id
 ), base as (
  select p.id,p.full_name,coalesce(ev.contacts,0) contacts,coalesce(ev.visits,0) visits,
   coalesce(ev.meetings,0) meetings,coalesce(ev.contracts,0) contracts,coalesce(dep.deposits,0)::numeric deposits
  from public.profiles p left join ev on ev.consultant_id=p.id left join dep on dep.consultant_id=p.id
  where p.role='agent' and p.is_active=true
 ), ranked as (
  select b.*,case when max(deposits) over()>0 then round(100*deposits/max(deposits) over(),1) else 0 end sc from base b
 )
 select id,full_name,contacts,visits,meetings,contracts,sc,
  dense_rank() over(order by deposits desc,contracts desc,meetings desc,visits desc,full_name)
 from ranked order by 8,7 desc;
$$;
revoke all on function public.get_public_consultant_performance(date) from public,anon;
grant execute on function public.get_public_consultant_performance(date) to authenticated;

create or replace function public.get_admin_consultant_performance(p_month date default date_trunc('month', current_date)::date)
returns table(consultant_id uuid,consultant_name text,contact_count bigint,visit_count bigint,meeting_count bigint,contract_count bigint,income_amount numeric,score numeric,rank_no bigint)
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception 'admin only'; end if;
 return query
 select p.consultant_id,p.consultant_name,p.contact_count,p.visit_count,p.meeting_count,p.contract_count,
  coalesce(sum(d.amount) filter(where d.status='approved'),0)::numeric,p.score,p.rank_no
 from public.get_public_consultant_performance(p_month) p
 left join public.consultant_deposits d on d.consultant_id=p.consultant_id
  and d.status='approved' and d.deposit_date>=date_trunc('month',coalesce(p_month,current_date)::timestamp)::date
  and d.deposit_date<(date_trunc('month',coalesce(p_month,current_date)::timestamp)+interval '1 month')::date
 group by p.consultant_id,p.consultant_name,p.contact_count,p.visit_count,p.meeting_count,p.contract_count,p.score,p.rank_no
 order by p.rank_no;
end; $$;
revoke all on function public.get_admin_consultant_performance(date) from public,anon;
grant execute on function public.get_admin_consultant_performance(date) to authenticated;
