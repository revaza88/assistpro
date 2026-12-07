-- Preparation only: run on the approved ASSIST database with a read-only role.
-- No credentials, payloads, SQL query text, DDL, grants or migrations are read/run.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';
SET LOCAL lock_timeout = '1s';
SELECT current_database() AS database_name, current_user AS inspection_role,
       current_setting('server_version') AS server_version,
       pg_size_pretty(pg_database_size(current_database())) AS database_size;
SELECT n.nspname AS schema_name, c.relname AS relation_name, c.relkind,
       pg_get_userbyid(c.relowner) AS owner
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'assist_intake' AND c.relkind IN ('r','p','S')
ORDER BY c.relkind,c.relname;
-- These are statistics estimates, NOT exact row counts or a data reconciliation.
SELECT schemaname,relname,n_live_tup AS estimated_live_rows
FROM pg_stat_user_tables WHERE schemaname='assist_intake' ORDER BY relname;
SELECT rolname,rolsuper,rolcreatedb,rolcreaterole,rolcanlogin,rolconnlimit
FROM pg_roles WHERE rolname=current_user OR rolname='assistpro';
SELECT grantee,table_schema,table_name,privilege_type
FROM information_schema.role_table_grants
WHERE table_schema='assist_intake' ORDER BY grantee,table_name,privilege_type;
ROLLBACK;
