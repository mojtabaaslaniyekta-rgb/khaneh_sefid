-- خانه سفید: افزودن ستون داده‌های فرم‌های تخصصی زونکن‌ها، بدون حذف داده‌های قبلی
alter table public.manager_archive_items
  add column if not exists data jsonb not null default '{}'::jsonb;
create index if not exists manager_archive_data_gin_idx
  on public.manager_archive_items using gin (data);
grant update on public.manager_archive_items to authenticated;
