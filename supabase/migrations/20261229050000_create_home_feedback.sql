-- 首頁信任卡私密意見回饋。只給伺服器 service role 讀寫。
-- 可重複執行。不建立 anon / authenticated 的 policy。
create table if not exists public.home_feedback (
  id text primary key,
  vote text not null,
  message text not null default '',
  category text,
  status text not null default 'NEW',
  device_type text,
  allow_contact boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.home_feedback enable row level security;
revoke all on public.home_feedback from public, anon, authenticated;
grant select, insert, update on public.home_feedback to service_role;
