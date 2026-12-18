import { notFound } from 'next/navigation';
import type { ComponentType } from 'react';
import { EmptyState } from '@/core/components/states/empty-state';
import { resolveModuleIcon } from '@/core/registry/icon-resolver';
import { getModuleById } from '@/core/registry/module-registry';

const MODULE_VIEW_LOADERS: Record<
  string,
  () => Promise<{ default: ComponentType }>
> = {
  kpi: () => import('@/modules/kpi'),
  finance: () => import('@/modules/finance'),
};

interface ModulePageProps {
  params: Promise<{ module: string }>;
}

export default async function DynamicModulePage({ params }: ModulePageProps) {
  const { module: moduleId } = await params;
  const mod = getModuleById(moduleId);

  if (!mod) {
    notFound();
  }

  const loader = MODULE_VIEW_LOADERS[mod.id];
  if (loader) {
    const { default: ModuleComponent } = await loader();
    return <ModuleComponent />;
  }

  const Icon = resolveModuleIcon(mod.iconName);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          {mod.name}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{mod.description}</p>
      </div>

      <EmptyState
        icon={Icon}
        title={`Module ${mod.name} đã được kết nối`}
        description="Core Shell và Dynamic Routing hoạt động bình thường. Tính năng CRUD, Filter và Tagging cho module này sẽ được triển khai ở Phase 2."
      />
    </div>
  );
}
