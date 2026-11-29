// An explicit test-only gate. Never consume the deployed DATABASE_URL or infer a
// database from PG* defaults. Production PostgreSQL activation is a separate task.
export function isolatedDatabaseUrl(value: string | undefined): string {
  if (!value) throw new Error('Explicit isolated PostgreSQL test URL required');
  let url: URL;
  try { url = new URL(value); } catch { throw new Error('Invalid PostgreSQL test URL'); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !['127.0.0.1','[::1]'].includes(url.hostname)
    || !/^\/assist_test_[a-z0-9_]+$/.test(url.pathname) || !url.username || !url.password || url.search || url.hash) {
    throw new Error('PostgreSQL test URL must target a named assist_test_* database on numeric loopback without URL options');
  }
  return value;
}
export function postgresTestConfig(env = process.env) {
  const mode = env.SUBMISSION_STORAGE ?? 'file';
  if (mode === 'file') return null;
  if (mode !== 'postgres-test') throw new Error('Unknown submission storage mode');
  if (env.INTAKE_MODE !== 'local' || !['127.0.0.1','::1'].includes(env.HOST ?? '') || env.INDEXING_ENABLED !== 'false') {
    throw new Error('PostgreSQL pilot requires local intake, loopback HOST and disabled indexing');
  }
  return { connectionString: isolatedDatabaseUrl(env.POSTGRES_TEST_DATABASE_URL) };
}
