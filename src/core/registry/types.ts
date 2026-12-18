export type ModuleGroup = 'workspace' | 'productivity' | 'crm' | 'system';

export interface ModuleGroupMeta {
  id: ModuleGroup;
  label: string;
  order: number;
}

export interface ModuleDefinition {
  id: string;
  name: string;
  description: string;
  iconName: string;
  route: string;
  group: ModuleGroup;
  order: number;
  enabled: boolean;
  permissions?: string[];
  keywords?: string[];
}
