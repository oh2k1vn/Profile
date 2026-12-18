import {
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { workspaceIdOrAllSchema } from '@/core/auth/workspace-constants';
import { users, workspaces } from '@/core/db/schema/core';

export const kpiCategoryValues = [
  'prt',
  'support',
  'bug',
  'external_customer',
] as const;

export const prtSizeValues = ['small', 'medium', 'large'] as const;

export const kpiStatusValues = [
  'todo',
  'in_dev',
  'dev_done',
  'fixing_bug',
  'done',
] as const;

const optionalUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) => val === '' || /^https?:\/\/.+/i.test(val),
    'Liên kết phải bắt đầu bằng http:// hoặc https://',
  );

export const kpiMetadataSchema = z.object({
  prdUrl: optionalUrlSchema.optional(),
  bugUrl: optionalUrlSchema.optional(),
  utaUrl: optionalUrlSchema.optional(),
  customerName: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export type KpiMetadata = z.infer<typeof kpiMetadataSchema>;

export const kpiItems = pgTable(
  'kpi_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    category: text('category').notNull(),
    prtSize: text('prt_size'),
    status: text('status').default('todo').notNull(),
    periodKey: text('period_key').notNull(),
    startedAt: date('started_at'),
    devCompletedAt: date('dev_completed_at'),
    bugFixedAt: date('bug_fixed_at'),
    metadata: jsonb('metadata').$type<KpiMetadata>().default({}).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('kpi_items_workspace_period_idx').on(
      table.workspaceId,
      table.periodKey,
      table.category,
    ),
    index('kpi_items_user_workspace_idx').on(table.userId, table.workspaceId),
  ],
);

export const kpiTargets = pgTable(
  'kpi_targets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    periodKey: text('period_key').notNull(),
    targetSmall: integer('target_small').default(0).notNull(),
    targetMedium: integer('target_medium').default(0).notNull(),
    targetLarge: integer('target_large').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex('kpi_targets_workspace_period_idx').on(
      table.workspaceId,
      table.periodKey,
    ),
    index('kpi_targets_user_workspace_idx').on(table.userId, table.workspaceId),
  ],
);

export const kpiItemInputSchema = z
  .object({
    id: z.string().uuid().optional(),
    workspaceId: workspaceIdOrAllSchema,
    title: z
      .string()
      .trim()
      .min(2, 'Tiêu đề tối thiểu 2 ký tự')
      .max(180, 'Tiêu đề tối đa 180 ký tự'),
    category: z.enum(kpiCategoryValues),
    prtSize: z.enum(prtSizeValues).nullable().optional(),
    status: z.enum(kpiStatusValues),
    periodKey: z
      .string()
      .regex(/^\d{4}-Q[1-4]$/, 'Kỳ KPI phải có định dạng YYYY-Q1..Q4'),
    startedAt: z.string().trim(),
    devCompletedAt: z.string().trim(),
    bugFixedAt: z.string().trim(),
    prdUrl: optionalUrlSchema,
    bugUrl: optionalUrlSchema,
    utaUrl: optionalUrlSchema,
    customerName: z.string().trim().max(100),
    notes: z.string().trim().max(1000),
  })
  .refine(
    (data) => data.category !== 'prt' || Boolean(data.prtSize),
    {
      message: 'PRT bắt buộc chọn phân loại Small, Medium hoặc Large',
      path: ['prtSize'],
    },
  );

export const kpiTargetInputSchema = z.object({
  workspaceId: workspaceIdOrAllSchema,
  periodKey: z
    .string()
    .regex(/^\d{4}-Q[1-4]$/, 'Kỳ KPI phải có định dạng YYYY-Q1..Q4'),
  targetSmall: z.number().int().min(0, 'Số lượng không được âm').max(999),
  targetMedium: z.number().int().min(0, 'Số lượng không được âm').max(999),
  targetLarge: z.number().int().min(0, 'Số lượng không được âm').max(999),
});

export type KpiItemRow = typeof kpiItems.$inferSelect;
export type KpiTargetRow = typeof kpiTargets.$inferSelect;
export type KpiItemInput = z.infer<typeof kpiItemInputSchema>;
export type KpiTargetInput = z.infer<typeof kpiTargetInputSchema>;
