# PROJECT GUIDELINES & CODING RULES (GEMINI.md)

## 1. PROJECT CONTEXT & TECH STACK

Đây là dự án **All-in-One Modular CRM & Personal Hub** tối ưu cho Free-Tier.

- **Framework:** Next.js (App Router), React, TypeScript (Strict Mode)
- **Styling & UI:** Tailwind CSS v4, shadcn/ui, Lucide Icons (Dark Mode mặc định)
- **State Management:** TanStack Query (Server State), Zustand (Global UI State), URL Search Params (Filter/Sort/Pagination)
- **Database & Auth:** Supabase (PostgreSQL + Auth)
- **ORM & Validation:** Drizzle ORM, Zod
- **Architecture:** Modular / Feature-based (`src/core/` và `src/modules/`)

---

## 2. KIẾN TRÚC MODULAR & CHỐNG HARDCODE (QUAN TRỌNG NHẤT)

1. **Tuyệt đối không hardcode menu, route hay danh sách module:**
   - Mọi module mới phải được đăng ký qua `src/core/registry/module-registry.ts`.
   - Sidebar, Router và Command Palette (`Cmd+K`) phải render động dựa trên `module-registry.ts`, không viết cứng JSX cho từng module trong Core Shell.
2. **Cách ly giữa các Module (Module Isolation):**
   - Mỗi module nằm gọn trong `src/modules/<module-name>/` (chứa riêng `components/`, `hooks/`, `actions/`, `schemas/`, `types.ts`).
   - **CẤM** import chéo trực tiếp nội bộ từ `modules/A` sang `modules/B`. Nếu cần giao tiếp hoặc dùng chung, phải đi qua `src/core/` (ví dụ: `entity_tags`, `activity_logs` hoặc shared hooks).
3. **Không hardcode cấu hình nghiệp vụ & giao diện:**
   - Không hardcode mã màu hex/rgb trực tiếp trong component; bắt buộc dùng CSS variables / Design Tokens của Tailwind (`bg-background`, `text-foreground`, `border-border`...).
   - Không hardcode danh sách status, priority, category rải rác trong UI; phải gom vào `constants.ts` hoặc cấu hình động qua schema/metadata.

---

## 3. CHUẨN CODE TYPESCRIPT & CLEAN FRONTEND

- **TypeScript Strict:** Cấm dùng `any` (dùng `unknown` + Zod parse nếu dữ liệu chưa rõ kiểu). Ưu tiên **Discriminated Unions** cho các trạng thái phức tạp (loading/error/success hoặc các biến thể dữ liệu).
- **Early Return:** Luôn kiểm tra điều kiện lỗi/rỗng và `return` sớm ở đầu hàm/component để tránh lồng `if/else` quá 2 cấp.
- **Tách biệt UI và Logic (Colocation):**
  - Component UI chỉ tập trung render và nhận props/callbacks.
  - Logic fetch data, biến đổi dữ liệu hoặc gọi mutation tách ra custom hooks (`use-<feature>.ts`) đặt ngay trong thư mục của module đó.
  - Không trừu tượng hóa sớm (Premature Abstraction): chỉ tách thành component dùng chung trong `src/core/components/` khi có ít nhất 2 module khác nhau thực sự sử dụng.
- **Server vs Client Components:**
  - Mặc định dùng React Server Components (RSC).
  - Chỉ gắn `'use client'` ở các component lá (leaf components) thực sự cần tương tác, hooks hoặc browser APIs.
- **Defensive Coding:** Luôn xử lý hủy request (AbortController / cơ chế cancel của TanStack Query), chặn double-submit trên nút bấm khi đang `isPending`, và dùng Semantic HTML chuẩn A11y.

---

## 4. CHUẨN DATABASE, DRIZZLE ORM & SERVER ACTIONS

1. **Bảo mật & Cô lập dữ liệu (Bắt buộc):**
   - Mọi truy vấn `SELECT`, `UPDATE`, `DELETE` trên bảng nghiệp vụ **bắt buộc** phải kiểm tra quyền sở hữu bằng cả `user_id` (lấy từ session phía server, KHÔNG tin tưởng `user_id` gửi từ client) và `workspace_id`.
2. **Kiểm soát cột `JSONB` (`metadata`):**
   - Mọi dữ liệu ghi vào hoặc đọc ra từ cột `metadata JSONB` bắt buộc phải có **Zod Schema** tương ứng để validate và suy luận kiểu (type inference). Không lưu object tự do không có schema.
3. **Chuẩn hóa phản hồi của Server Actions / API:**
   - Không throw raw error ra UI. Luôn trả về cấu trúc đồng nhất:
     ```ts
     type ActionResult<T> =
       | { success: true; data: T }
       | { success: false; error: string; fieldErrors?: Record<string, string[]> };
     ```
4. **Hiệu năng & Free-Tier:**
   - Tránh lỗi N+1 query (dùng `join` hoặc Drizzle relational queries có chọn lọc cột cần thiết thay vì `select *`).
   - Mọi danh sách (list) đều phải có phân trang (`limit`/`offset` hoặc cursor) — không query toàn bộ bảng.

---

## 5. CHUẨN UI / UX

- **Đầy đủ 4 trạng thái:** Mọi màn hình hoặc widget hiển thị dữ liệu bắt buộc phải xử lý đủ:
  1. `Loading` (dùng Skeleton đúng bố cục, không dùng spinner xoay đơn điệu cho cả trang).
  2. `Empty State` (thông báo rõ ràng + nút CTA tạo mới).
  3. `Error State` (thông báo lỗi dễ hiểu + nút thử lại).
  4. `Success` (dữ liệu chuẩn).
- **Form:** Dùng `react-hook-form` kết hợp `@hookform/resolvers/zod` và component Form của `shadcn/ui`. Hiển thị lỗi inline theo từng trường.

---

## 6. QUY TRÌNH LÀM VIỆC CỦA AI AGENT

1. **Đọc `PLAN.md` trước khi code:** Luôn kiểm tra `PLAN.md` và `module-registry.ts` để bám sát thiết kế hiện tại.
2. **Không tự ý cài thêm thư viện:** Nếu cần thêm package ngoài Tech Stack đã chốt, phải đề xuất và giải thích lý do trước khi cài.
3. **Thay đổi tập trung (Scoped Diff):** Khi làm việc ở một module, không tự ý sửa đổi code ở Core hoặc module khác nếu không được yêu cầu.
4. **Tự kiểm tra trước khi bàn giao:** Đảm bảo không còn lỗi TypeScript (`tsc --noEmit`), không còn import thừa, không để lại `console.log` debug.
