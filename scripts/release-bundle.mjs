// Produces review artifacts only. No Docker, network, SQL execution or deployment.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {prepareRelease} from './prepare-release.mjs';
import {baseRuntimeGrants,staffRuntimeGrants} from './lib/runtime-grants.mjs';
const identity=prepareRelease();
const proposal=JSON.parse(await readFile('deploy/production-readiness.proposal.json','utf8'));
const migrations=await Promise.all(proposal.productionStorageDesign.migrationFiles.map(async file=>({file,sha256:createHash('sha256').update((await readFile('migrations/'+file,'utf8')).replaceAll('\r\n','\n')).digest('hex')})));
const directory='.artifacts/release-bundle/'+identity.commit;
await mkdir(directory,{recursive:true});
const grants=`-- REVIEW ONLY. Existing database; apply only after separate approval.\n-- Group roles have NOLOGIN: never seed fake staff or share a password.\nBEGIN;\nCREATE ROLE assist_migrator NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;\nCREATE ROLE assist_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;\nCREATE ROLE assist_backup NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;\n-- Operator maps separately provisioned login identities to these group roles.\n-- Migrator must own assist_intake; reconcile existing ownership before applying.\n-- Backup uses only the approved schema; no write/default privileges.\nGRANT USAGE ON SCHEMA assist_intake TO assist_backup;\nGRANT SELECT ON ALL TABLES IN SCHEMA assist_intake TO assist_backup;\nGRANT SELECT ON ALL SEQUENCES IN SCHEMA assist_intake TO assist_backup;\n${baseRuntimeGrants('assist_runtime')}\n${staffRuntimeGrants('assist_runtime')}\nCOMMIT;\n`;
const plan={schemaVersion:1,status:'review-only',identity,node:process.version,hosting:proposal.hosting,migrations,sqlExecution:false,productionTouched:false,
 requiredOperatorChecks:['Review actual DB roles/schema ownership and existing privileges before SQL; CREATE ROLE deliberately fails if already present','Run the existing checksum migration contract as approved migrator; do not run test URL on production','Attach existing private PG network without published DB port; retain named data volume','Mount distinct secrets; no DB credentials in build args','OIDC/MFA/real login mapping remains a separate gate; no synthetic account import','Retain old image and protected env snapshot; preserve port3500/domain; no automatic main merge']};
await writeFile(directory+'/plan.json',JSON.stringify(plan,null,2)+'\n');
await writeFile(directory+'/runtime-grants.review.sql',grants);
console.log(JSON.stringify({directory,commit:identity.commit,tree:identity.tree,dirty:identity.dirty,migrations:migrations.length,productionTouched:false}));
