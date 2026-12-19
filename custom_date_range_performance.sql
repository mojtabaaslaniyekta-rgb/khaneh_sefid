
-- گزارش محرمانه عملکرد مدیر در بازه دلخواه
create or replace function public.get_admin_consultant_performance_range(p_start_date date, p_end_date date)
returns table(consultant_id uuid, consultant_name text, contact_count bigint, visit_count bigint, meeting_count bigint, contract_count bigint, income_amount numeric, score numeric, rank_no bigint)
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception 'admin only'; end if;
 if p_start_date is null or p_end_date is null or p_end_date < p_start_date then raise exception 'invalid date range'; end if;
 return query with ev as (
  select consultant_id,
   count(*) filter(where event_type='contact') contacts,
   count(*) filter(where event_type='visit') visits,
   count(*) filter(where event_type='meeting') meetings,
   count(*) filter(where event_type='contract') contracts
  from public.activity_events
  where created_at >= p_start_date::timestamp and created_at < (p_end_date + 1)::timestamp
  group by consultant_id
 ), dep as (
  select consultant_id, coalesce(sum(amount),0)::numeric income
  from public.consultant_deposits
  where status='approved' and deposit_date >= p_start_date and deposit_date <= p_end_date
  group by consultant_id
 ), base as (
  select p.id,p.full_name,coalesce(ev.contacts,0)::bigint contacts,coalesce(ev.visits,0)::bigint visits,
   coalesce(ev.meetings,0)::bigint meetings,coalesce(ev.contracts,0)::bigint contracts,coalesce(dep.income,0)::numeric income
  from public.profiles p left join ev on ev.consultant_id=p.id left join dep on dep.consultant_id=p.id
  where p.role='agent' and p.is_active=true
 ), ranked as (
  select b.*,case when max(income) over()>0 then round(100*income/nullif(max(income) over(),0),1) else 0 end sc from base b
 )
 select id,full_name,contacts,visits,meetings,contracts,income,sc,
  dense_rank() over(order by income desc,contracts desc,meetings desc,visits desc,full_name)
 from ranked order by 9,8 desc;
end; $$;
revoke all on function public.get_admin_consultant_performance_range(date,date) from public,anon;
grant execute on function public.get_admin_consultant_performance_range(date,date) to authenticated;
