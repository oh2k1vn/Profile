# ROLE & OBJECTIVE

Bạn đóng vai Senior Fullstack Software Architect & Tech Lead.
Nhiệm vụ của bạn trong lượt này là **LẬP KẾ HOẠCH TRIỂN KHAI CHI TIẾT (Implementation Plan)** cho một dự án cá nhân Fullstack dạng **All-in-One Modular CRM & Personal Hub**.

> **QUY TẮC BẮT BUỘC:** KHÔNG tự ý tạo file hay viết code trong bước này. Hãy trình bày bản kế hoạch rõ ràng, có cấu trúc để tôi review và chốt phương án trước.

---

# 1. BỐI CẢNH & MỤC TIÊU DỰ ÁN

- **Mục đích:** Xây dựng một Dashboard trung tâm quản lý tổng hợp nhiều chủ đề, nhiều dự án và thông tin cá nhân (ví dụ: Quản lý dự án/Task, CRM khách hàng/đối tác, Kho ghi chú & tài nguyên, Theo dõi tài chính/tài sản...).
- **Yêu cầu cốt lõi:**
  1. **Kiến trúc Modular (Plugin-like):** Có thể cắm thêm hoặc tắt/mở các module độc lập mà không làm phình to hay phá vỡ core.
  2. **Đa không gian (Multi-Workspace):** Phân tách dữ liệu rạch ròi theo từng ngữ cảnh (VD: Cá nhân, Dự án A, Khách hàng B...) thông qua `workspace_id`.
  3. **Dữ liệu linh hoạt:** Hỗ trợ mở rộng thuộc tính riêng (custom fields) cho từng chủ đề mà không phải migrate database liên tục.
  4. **Tối ưu Free-Tier (0đ giai đoạn đầu):** Tối giản hạ tầng, tránh các dịch vụ tốn phí hoặc dễ chạm giới hạn miễn phí.

---

# 2. TECH STACK ĐÃ CHỐT

- **Framework:** Next.js (App Router) + TypeScript (Strict mode)
- **UI/Styling:** Tailwind CSS v4 + shadcn/ui + Lucide Icons (Ưu tiên Dark Mode mặc định)
- **Data Fetching & State:** TanStack Query (server state) + Zustand (global UI state: active workspace, sidebar, command palette)
- **Database & Auth:** Supabase (PostgreSQL + Supabase Auth)
- **ORM:** Drizzle ORM
- **Storage (dự phòng mở rộng):** Cloudflare R2
- **Deploy:** Vercel (Hobby)

---

# 3. YÊU CẦU KIẾN TRÚC BẮT BUỘC

1. **Feature-based / Modular Folder Structure:**
   - Tách riêng phần lõi (`src/core/` hoặc `src/shared/`) và từng module (`src/modules/<module-name>/`).
   - Có cơ chế `module-registry.ts` khai báo metadata (id, name, icon, route, permissions, enabled) để Sidebar và Router render động.
2. **Database Lai (Relational + JSONB):**
   - Bảng lõi chuẩn hóa: `users`, `workspaces`, `tags`, `entity_tags`, `activity_logs`.
   - Các bảng nghiệp vụ có cột `metadata` kiểu `JSONB` để lưu custom fields theo từng module.
   - Đảm bảo phân tách dữ liệu chặt chẽ theo `user_id` và `workspace_id`.
3. **Trải nghiệm sử dụng (UX):**
   - Có sẵn thiết kế cho **Global Command Palette (`Ctrl/Cmd + K`)** để tìm kiếm/nhảy nhanh xuyên suốt các module.
   - Xử lý đầy đủ các trạng thái: Loading (Skeleton), Empty State, Error Boundary và Form Validation (Zod).

---

# 4. ĐẦU RA BẠN CẦN CUNG CẤP TRONG PLAN

Hãy xuất bản kế hoạch theo đúng 5 phần sau:

1. **Cấu trúc thư mục (Directory Tree):** Chi tiết đến mức file/folder chính cho Core Shell và 2 module mẫu đầu tiên (_Projects/Tasks_ và _Notes/Resources_).
2. **Thiết kế Database (Drizzle Schema Overview):** Liệt kê các bảng lõi, quan hệ khóa ngoại (FK), chỉ mục (Index) quan trọng và cấu trúc mẫu cho cột `JSONB`.
3. **Thiết kế `Module Registry` Contract:** Định nghĩa TypeScript interface cho một module và cách Core Shell nạp (load) module đó vào Sidebar/Routing.
4. **Lộ trình triển khai theo từng Phase (Phased Roadmap):**
   - **Phase 1 (Core Shell & Auth):** Setup repo, DB, Auth, Layout Dashboard, Workspace Switcher, `module-registry`.
   - **Phase 2 (MVP Modules):** Hoàn thiện CRUD + Filter + Tagging cho 2 module đầu tiên.
   - **Phase 3 (Global Features & Polish):** Command Palette `Cmd+K`, Activity Log, tối ưu hiệu năng & Deploy Vercel.
   - _Mỗi Phase cần ghi rõ: Danh sách task cụ thể + Tiêu chí hoàn thành (Definition of Done)._
5. **Rủi ro & Checklist bảo vệ Free-Tier:** Các lưu ý về giới hạn Supabase/Vercel, tránh N+1 query, bảo mật API/Server Actions.

Sau khi trình bày xong, hãy hỏi tôi xem có muốn điều chỉnh 2 module MVP đầu tiên hay cấu trúc bảng nào trước khi bắt đầu Phase 1 không.
