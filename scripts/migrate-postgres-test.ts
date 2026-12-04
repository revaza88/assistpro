import { Pool, type PoolClient } from 'pg';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { isolatedDatabaseUrl } from '../server/postgres-test-config';

export async function migratePostgresTest(connectionString: string) {
  const pool = new Pool({connectionString:isolatedDatabaseUrl(connectionString),connectionTimeoutMillis:3000});
  const files = ['001-intake.sql','002-file-import-journal.sql','003-test-staff-acceptance.sql','004-staff-pilot.sql','005-private-pilot.sql','006-integration-outbox.sql','007-intake-lifecycle.sql','008-content-documents.sql'];
  const migrations = await Promise.all(files.map(async (file,index) => {
    // Git checkouts may use CRLF on Windows and LF on Linux/Dokploy.
    const sql=(await readFile(new URL('../migrations/'+file,import.meta.url),'utf8')).replaceAll('\r\n','\n');
    return {version:index+1,sql,checksum:createHash('sha256').update(sql).digest('hex')};
  }));
  let client:PoolClient|undefined;
  try {
    client=await pool.connect();
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(71422001)");
    await client.query('CREATE SCHEMA IF NOT EXISTS assist_intake');
    await client.query('REVOKE ALL ON SCHEMA assist_intake FROM PUBLIC');
    await client.query('CREATE TABLE IF NOT EXISTS assist_intake.migrations(version integer PRIMARY KEY, checksum text NOT NULL)');
    for(const {version,sql,checksum} of migrations){
      const prior=(await client.query('SELECT checksum FROM assist_intake.migrations WHERE version=$1',[version])).rows[0];
      if(prior && prior.checksum!==checksum)throw new Error('Migration checksum differs; never rewrite an applied migration');
      if(!prior){await client.query(sql);await client.query('INSERT INTO assist_intake.migrations VALUES($1,$2)',[version,checksum]);}
    }
    await client.query('COMMIT');
  } catch(error){if(client)await client.query('ROLLBACK');throw error;}
  finally{client?.release();await pool.end();}
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  await migratePostgresTest(process.env.POSTGRES_TEST_ADMIN_URL??'');console.log('Isolated test migration complete');
}
