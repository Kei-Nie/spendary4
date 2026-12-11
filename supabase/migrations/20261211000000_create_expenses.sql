-- Spendary: 每笔消费都有主人（教程 Part 6）
-- 只开放核心界面真正用到的操作：已登录用户读取、插入、删除自己的消费记录。
-- 没有 UPDATE（编辑消费留到课后），也不给匿名用户（anon）任何权限。

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  spent_on date not null,
  cents integer not null check (cents > 0 and cents <= 999999999),
  category text not null check (category in ('餐饮', '交通', '购物', '休闲', '其他')),
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);

comment on table public.expenses is 'Spendary 消费记录。每行属于 user_id 对应的账号，由 RLS 保证只有主人能访问。';

-- owner index：按「谁的、哪一天」查询
create index expenses_user_id_spent_on_idx on public.expenses (user_id, spent_on);

-- Grants：先收回所有默认权限，再只给已登录角色最小权限。
-- 新 Supabase 项目不会自动把新表暴露给 Data API，这几条 grant 同时负责让 App 能通过 Data API 访问它。
revoke all on table public.expenses from anon, authenticated;
grant select, insert, delete on table public.expenses to authenticated;

-- Row Level Security：grant 决定能不能碰这张表，RLS 决定能碰哪些行。
alter table public.expenses enable row level security;

create policy "Owners can read their expenses"
  on public.expenses for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Owners can add their expenses"
  on public.expenses for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Owners can delete their expenses"
  on public.expenses for delete
  to authenticated
  using ((select auth.uid()) = user_id);
