# Modular Hub — All-in-One CRM & Personal Workspace

> **Live Demo:** `https://<your-vercel-domain>.vercel.app` *(cập nhật domain từ Vercel Dashboard → Project → Domains)*

All-in-One Modular CRM & Personal Hub được xây dựng theo kiến trúc **Modular / Feature-based**, tối ưu cho **Free-Tier** (Vercel Hobby + Supabase Free + GitHub Actions).

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack), React 19, TypeScript (Strict Mode)
- **Styling & UI:** Tailwind CSS v4, Lucide Icons, Sonner (Dark Mode mặc định)
- **State & Validation:** TanStack Query, Zustand, React Hook Form + Zod
- **Database & Auth:** Supabase (PostgreSQL + Supabase Auth)
- **ORM:** Drizzle ORM (`postgres` driver với `prepare: false` cho Supabase Transaction Pooler)
- **CI/CD & Keep-Alive:** GitHub Actions ([deploy-vercel.yml](.github/workflows/deploy-vercel.yml), [supabase-keepalive.yml](.github/workflows/supabase-keepalive.yml))

## Kiến trúc & Modules

- **Core (`src/core/`)**: Auth, Session, Multi-Workspace (`workspaces`), `module-registry.ts`, Dashboard Overview, Account Settings.
- **Modules (`src/modules/`)**:
  - `finance`: Quản lý giao dịch thu/chi (`finance_transactions`) và công nợ (`finance_debts`).
  - `kpi`: Theo dõi mục tiêu (`kpi_targets`) và chỉ số KPI theo kỳ (`kpi_items`).

## Chạy Local

```bash
pnpm install
cp .env.example .env.local
# Điền NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, DATABASE_URL vào .env.local
pnpm db:push
pnpm dev
```

## Deploy

- **Vercel:** Import repo và cấu hình các biến môi trường `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `DATABASE_URL` (port `6543` Transaction Pooler).
- **GitHub Actions:**
  - `deploy-vercel.yml`: Tự động chạy `pnpm typecheck` và deploy production khi push `main` (cần `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`).
  - `supabase-keepalive.yml`: Tự động ping nhẹ Supabase 2 lần/tuần để tránh bị pause sau 7 ngày không hoạt động (cần `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`).
