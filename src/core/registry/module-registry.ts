import type { UserRole } from '@/core/db/schema/core';
import type { ModuleDefinition, ModuleGroup, ModuleGroupMeta } from './types';

export const MODULE_GROUPS: Record<ModuleGroup, ModuleGroupMeta> = {
  workspace: { id: 'workspace', label: 'Không gian', order: 1 },
  productivity: { id: 'productivity', label: 'Công việc & Tri thức', order: 2 },
  crm: { id: 'crm', label: 'Khách hàng & Đối tác', order: 3 },
  system: { id: 'system', label: 'Hệ thống', order: 4 },
};

export const MODULE_REGISTRY: readonly ModuleDefinition[] = [
  {
    id: 'kpi',
    name: 'KPI Công việc',
    description:
      'Theo dõi PRT (Small/Medium/Large), Support, Bug, Customer ngoài và cảnh báo KPI kỳ vọng.',
    iconName: 'bar-chart-3',
    route: '/kpi',
    group: 'productivity',
    order: 1,
    enabled: true,
    keywords: ['kpi', 'prt', 'support', 'bug', 'customer', 'prd', 'uta'],
  },
  {
    id: 'finance',
    name: 'Tài chính & Công nợ',
    description:
      'Quản lý dòng tiền vào/ra, nợ vay, thẻ tín dụng, mượn vay bạn bè và phân tích sức khỏe tài chính.',
    iconName: 'wallet',
    route: '/finance',
    group: 'productivity',
    order: 2,
    enabled: true,
    keywords: ['finance', 'money', 'debt', 'credit', 'tài chính', 'nợ', 'tín dụng'],
  },
  {
    id: 'projects',
    name: 'Projects & Tasks',
    description: 'Quản lý dự án, đầu việc, tiến độ và thuộc tính mở rộng.',
    iconName: 'folder-kanban',
    route: '/projects',
    group: 'productivity',
    order: 3,
    enabled: true,
    keywords: ['project', 'task', 'todo', 'kanban', 'dự án', 'công việc'],
  },
  {
    id: 'notes',
    name: 'Notes & Resources',
    description: 'Kho ghi chú, tài liệu tham khảo và liên kết cá nhân.',
    iconName: 'file-text',
    route: '/notes',
    group: 'productivity',
    order: 4,
    enabled: true,
    keywords: ['note', 'resource', 'bookmark', 'ghi chú', 'tài nguyên'],
  },
  {
    id: 'admin',
    name: 'Quản trị User & Workspace',
    description:
      'Tạo tài khoản cấp dưới, cấp Workspace và theo dõi toàn bộ Workspace hệ thống.',
    iconName: 'shield-check',
    route: '/admin',
    group: 'system',
    order: 9,
    enabled: true,
    permissions: ['admin'],
    keywords: ['admin', 'user', 'workspace', 'quản trị', 'tài khoản', 'phân quyền'],
  },
  {
    id: 'account',
    name: 'Tài khoản',
    description: 'Cập nhật hồ sơ cá nhân và đổi mật khẩu đăng nhập.',
    iconName: 'settings',
    route: '/account',
    group: 'system',
    order: 10,
    enabled: true,
    keywords: ['account', 'profile', 'password', 'tài khoản', 'mật khẩu'],
  },
];

export function getAssignableModules(): ModuleDefinition[] {
  return MODULE_REGISTRY.filter(
    (mod) => mod.enabled && mod.group !== 'system',
  ).sort((a, b) => a.order - b.order);
}

export function getEnabledModules(
  role: UserRole = 'user',
  allowedModules?: string[] | null,
): ModuleDefinition[] {
  return MODULE_REGISTRY.filter((mod) => {
    if (!mod.enabled) return false;
    if (mod.permissions && mod.permissions.length > 0) {
      return mod.permissions.includes(role);
    }
    if (
      role !== 'admin' &&
      mod.group !== 'system' &&
      Array.isArray(allowedModules)
    ) {
      return allowedModules.includes(mod.id);
    }
    return true;
  }).sort((a, b) => a.order - b.order);
}

export function isModuleAllowedForWorkspace(
  moduleId: string,
  role: UserRole,
  allowedModules?: string[] | null,
): boolean {
  if (role === 'admin') return true;
  const mod = getModuleById(moduleId);
  if (!mod) return false;
  if (mod.permissions && mod.permissions.length > 0) {
    return mod.permissions.includes(role);
  }
  if (mod.group === 'system') return true;
  if (!Array.isArray(allowedModules)) return true;
  return allowedModules.includes(moduleId);
}

export function getModuleById(id: string): ModuleDefinition | undefined {
  return MODULE_REGISTRY.find((mod) => mod.id === id && mod.enabled);
}
