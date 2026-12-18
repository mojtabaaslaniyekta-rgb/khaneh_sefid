-- Amlak-v2: three separate file banks + private photo storage
-- Run once in Supabase SQL Editor as project owner.

create table if not exists public.manager_properties (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id) on delete restrict,
  title text not null,
  deal_group text,
  category text,
  source_name text,
  area text,
  area_m2 numeric,
  price_text text,
  details_short text,
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.property_photos (
  id uuid primary key default gen_random_uuid(),
  property_id uuid references public.properties(id) on delete cascade,
  manager_property_id uuid references public.manager_properties(id) on delete cascade,
  source text not null check (source in ('agent','manager')),
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  storage_path text not null unique,
  photo_order smallint not null check (photo_order between 1 and 4),
  created_at timestamptz not null default now(),
  constraint property_photo_one_parent check (
    (source='agent' and property_id is not null and manager_property_id is null) or
    (source='manager' and manager_property_id is not null and property_id is null)
  )
);
create unique index if not exists property_photos_agent_order_uq on public.property_photos(property_id,photo_order) where property_id is not null;
create unique index if not exists property_photos_manager_order_uq on public.property_photos(manager_property_id,photo_order) where manager_property_id is not null;

alter table public.manager_properties enable row level security;
alter table public.property_photos enable row level security;
grant select,insert,update,delete on public.manager_properties to authenticated;
grant select,insert,delete on public.property_photos to authenticated;

drop policy if exists manager_properties_admin_all on public.manager_properties;
create policy manager_properties_admin_all on public.manager_properties for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists property_photos_read on public.property_photos;
create policy property_photos_read on public.property_photos for select to authenticated using (
  (source='manager' and public.is_admin()) or
  (source='agent' and exists (
    select 1 from public.properties p where p.id=property_photos.property_id
      and (public.is_admin() or p.owner_consultant_id=auth.uid() or p.visibility='shared')
  ))
);
drop policy if exists property_photos_insert on public.property_photos;
create policy property_photos_insert on public.property_photos for insert to authenticated with check (
  uploaded_by=auth.uid() and public.is_active_user() and (
    (source='manager' and public.is_admin() and exists(select 1 from public.manager_properties m where m.id=manager_property_id and m.created_by=auth.uid())) or
    (source='agent' and exists(select 1 from public.properties p where p.id=property_id and p.owner_consultant_id=auth.uid()))
  )
);
drop policy if exists property_photos_delete on public.property_photos;
create policy property_photos_delete on public.property_photos for delete to authenticated using (
  public.is_admin() or (source='agent' and exists(select 1 from public.properties p where p.id=property_id and p.owner_consultant_id=auth.uid()))
);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('property-photos','property-photos',false,8388608,array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public=false,file_size_limit=8388608,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists property_photos_storage_read on storage.objects;
create policy property_photos_storage_read on storage.objects for select to authenticated using (
  bucket_id='property-photos' and (
    (split_part(name,'/',1)='manager' and public.is_admin()) or
    (split_part(name,'/',1)='agent' and exists(
      select 1 from public.properties p where p.id::text=split_part(name,'/',3)
      and (public.is_admin() or p.owner_consultant_id=auth.uid() or p.visibility='shared')
    ))
  )
);
drop policy if exists property_photos_storage_insert on storage.objects;
create policy property_photos_storage_insert on storage.objects for insert to authenticated with check (
  bucket_id='property-photos' and split_part(name,'/',2)=auth.uid()::text and public.is_active_user() and (
    (split_part(name,'/',1)='manager' and public.is_admin() and exists(select 1 from public.manager_properties m where m.id::text=split_part(name,'/',3) and m.created_by=auth.uid())) or
    (split_part(name,'/',1)='agent' and exists(select 1 from public.properties p where p.id::text=split_part(name,'/',3) and p.owner_consultant_id=auth.uid()))
  )
);
drop policy if exists property_photos_storage_delete on storage.objects;
create policy property_photos_storage_delete on storage.objects for delete to authenticated using (
  bucket_id='property-photos' and (
    (split_part(name,'/',1)='manager' and public.is_admin()) or
    (split_part(name,'/',1)='agent' and (public.is_admin() or exists(select 1 from public.properties p where p.id::text=split_part(name,'/',3) and p.owner_consultant_id=auth.uid())))
  )
);

-- Guard against more than four registered photos per property.
create or replace function public.enforce_property_photo_limit()
returns trigger language plpgsql set search_path=public as $$
declare n integer;
begin
  if new.source='agent' then
    select count(*) into n from public.property_photos where property_id=new.property_id and id<>coalesce(new.id,'00000000-0000-0000-0000-000000000000'::uuid);
  else
    select count(*) into n from public.property_photos where manager_property_id=new.manager_property_id and id<>coalesce(new.id,'00000000-0000-0000-0000-000000000000'::uuid);
  end if;
  if n>=4 then raise exception 'حداکثر چهار عکس برای هر فایل مجاز است.'; end if;
  return new;
end; $$;
drop trigger if exists property_photo_limit_trigger on public.property_photos;
create trigger property_photo_limit_trigger before insert or update on public.property_photos for each row execute function public.enforce_property_photo_limit();
