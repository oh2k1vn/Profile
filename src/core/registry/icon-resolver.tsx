import {
  BarChart3,
  Briefcase,
  FileText,
  FolderKanban,
  Layers,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  User,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
  'bar-chart-3': BarChart3,
  briefcase: Briefcase,
  'file-text': FileText,
  'folder-kanban': FolderKanban,
  layers: Layers,
  'layout-dashboard': LayoutDashboard,
  settings: Settings,
  'shield-check': ShieldCheck,
  user: User,
  users: Users,
  wallet: Wallet,
};

export function resolveModuleIcon(iconName: string): LucideIcon {
  return ICON_MAP[iconName] ?? Layers;
}

interface ModuleIconProps {
  name: string;
  className?: string;
}

export function ModuleIcon({ name, className }: ModuleIconProps) {
  switch (name) {
    case 'bar-chart-3':
      return <BarChart3 className={className} />;
    case 'briefcase':
      return <Briefcase className={className} />;
    case 'file-text':
      return <FileText className={className} />;
    case 'folder-kanban':
      return <FolderKanban className={className} />;
    case 'layout-dashboard':
      return <LayoutDashboard className={className} />;
    case 'settings':
      return <Settings className={className} />;
    case 'shield-check':
      return <ShieldCheck className={className} />;
    case 'user':
      return <User className={className} />;
    case 'users':
      return <Users className={className} />;
    case 'wallet':
      return <Wallet className={className} />;
    default:
      return <Layers className={className} />;
  }
}
