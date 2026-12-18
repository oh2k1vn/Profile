import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { z } from 'zod';

export const activityLogPayloadSchema = z.object({
  title: z.string().optional(),
  summary: z.string().optional(),
  changes: z.record(z.string(), z.unknown()).optional(),
});

export type ActivityLogPayload = z.infer<typeof activityLogPayloadSchema>;

export const userRoleValues = ['admin', 'user'] as const;
export type UserRole = (typeof userRoleValues)[number];

export const allowedModulesSchema = z.array(z.string()).nullable();

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey(),
    email: text('email').notNull(),
    fullName: text('full_name'),
    avatarUrl: text('avatar_url'),
    role: text('role').$type<UserRole>().default('user').notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    createdBy: uuid('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('users_email_idx').on(table.email)],
);

export const workspaces = pgTable(
  'workspaces',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    icon: text('icon').default('briefcase').notNull(),
    isDefault: boolean('is_default').default(false).notNull(),
    allowedModules: jsonb('allowed_modules').$type<string[] | null>().default(null),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('workspaces_user_id_idx').on(table.userId),
    uniqueIndex('workspaces_user_slug_idx').on(table.userId, table.slug),
  ],
);

export const tags = pgTable(
  'tags',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    colorToken: text('color_token').default('primary').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('tags_user_workspace_idx').on(table.userId, table.workspaceId),
    uniqueIndex('tags_workspace_name_idx').on(table.workspaceId, table.name),
  ],
);

export const entityTags = pgTable(
  'entity_tags',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    entityType: text('entity_type').notNull(),
    entityId: uuid('entity_id').notNull(),
    tagId: uuid('tag_id')
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('entity_tags_lookup_idx').on(
      table.workspaceId,
      table.entityType,
      table.entityId,
    ),
    uniqueIndex('entity_tags_unique_idx').on(
      table.workspaceId,
      table.entityType,
      table.entityId,
      table.tagId,
    ),
  ],
);

export const activityLogs = pgTable(
  'activity_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    entityType: text('entity_type').notNull(),
    entityId: uuid('entity_id').notNull(),
    action: text('action').notNull(),
    payload: jsonb('payload').$type<ActivityLogPayload>().default({}).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('activity_logs_workspace_created_idx').on(
      table.workspaceId,
      table.createdAt,
    ),
    index('activity_logs_user_id_idx').on(table.userId),
  ],
);

export type UserRow = typeof users.$inferSelect;
export type WorkspaceRow = typeof workspaces.$inferSelect;
export interface WorkspaceWithOwner extends WorkspaceRow {
  ownerEmail: string;
  ownerFullName: string | null;
}
export type TagRow = typeof tags.$inferSelect;
export type EntityTagRow = typeof entityTags.$inferSelect;
export type ActivityLogRow = typeof activityLogs.$inferSelect;
