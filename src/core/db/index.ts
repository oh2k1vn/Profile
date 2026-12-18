import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

const globalForDb = globalThis as unknown as {
  postgresClient: ReturnType<typeof postgres> | undefined;
};

export function isDrizzleConfigured(): boolean {
  const url = process.env.DATABASE_URL;
  return Boolean(url && !url.includes('[YOUR-DATABASE-PASSWORD]'));
}

function createPostgresClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || connectionString.includes('[YOUR-DATABASE-PASSWORD]')) {
    throw new Error(
      'DATABASE_URL is not configured with a valid database password.',
    );
  }
  // prepare: false is required for Supabase Transaction Pooler (port 6543)
  return postgres(connectionString, { prepare: false, max: 1 });
}

export function getDb() {
  if (!globalForDb.postgresClient) {
    globalForDb.postgresClient = createPostgresClient();
  }
  return drizzle(globalForDb.postgresClient, { schema });
}

export type AppDatabase = ReturnType<typeof getDb>;
