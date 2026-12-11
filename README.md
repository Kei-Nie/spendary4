# Spendary

移动优先的消费日记：每笔消费变成一颗圆点。前端是 React + Vite，发布在 GitHub Pages；账号和消费记录放在 Supabase，每个账号只能看到自己的记录（Row Level Security）。

## 代码结构

| 文件 | 负责什么 |
| --- | --- |
| `src/ledger.js` | 纯逻辑：金额解析、日期、添加/删除、当日总额、坏数据校验、App 记录 ⇄ 数据库行。不碰界面、不连网络，适合写单元测试。 |
| `src/expenseStore.js` | 读写 Supabase `expenses` 表，以及把旧版 localStorage 记录迁移到云端。 |
| `src/useSession.js` | 当前 Supabase 登录会话。 |
| `src/App.jsx` / `src/Account.jsx` | 界面。 |
| `supabase/migrations/` | 数据库结构：`expenses` 表、owner index、最小 grants、RLS policies。 |

## 第一次配置 Supabase

1. 在 Supabase dashboard 的 **Authentication → Sign In / Providers → Email** 中保持 Email 登录开启（课堂上可以关闭 **Confirm email**）。
2. 执行数据库迁移，任选一种：
   - 打开 **SQL Editor**，粘贴 `supabase/migrations/20261211000000_create_expenses.sql` 全文并运行；或者
   - 用 Supabase CLI：`supabase link --project-ref <你的 project ref>`，再 `supabase db push`。
3. 打开 **Advisors → Security Advisor**，确认 `public.expenses` 没有 “RLS disabled” 一类的警告。
4. 本地开发：在项目根目录新建 `.env.local`（已被 `.gitignore` 忽略）：

   ```
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

5. GitHub Pages：在仓库 **Settings → Secrets and variables → Actions → Variables** 中设置同名的两个变量。

只使用 publishable key。**永远不要**把 secret key 或 service-role key 放进前端代码、仓库或截图，它们会绕过 RLS。

## 常用命令

```
npm install
npm run dev
npm run lint
npm run build
```
