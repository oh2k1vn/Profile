import { z } from 'zod';

export const ALL_WORKSPACES_ID = 'all' as const;

export const workspaceIdOrAllSchema = z.union([
  z.literal(ALL_WORKSPACES_ID),
  z.string().uuid('Workspace ID không hợp lệ'),
]);
