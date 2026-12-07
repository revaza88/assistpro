// Build and audit ONE disposable local Node24 release. No hosting/DB credentials.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {mkdir,mkdtemp,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {auditRelease} from './audit-release.mjs';
import {freemem} from 'node:os';
import {prepareRelease} from './prepare-release.mjs';
import {captureRollback} from './lib/rollback-capture.mjs';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
assert.equal(git('status','--porcelain'),'','Use a clean committed checkout; never hide local changes');
assert.ok(freemem()>=1024**3,'Local image build needs at least1GiB available RAM; do not exhaust the host or substitute an unverified old image');
const {commit,tree}=prepareRelease();
// A shallow CI checkout still contains parent IDs in the current commit object.
const parent=git('cat-file','-p','HEAD').match(/^parent ([a-f0-9]{40})$/m)?.[1];
assert.ok(parent,'An actual parent commit ID is required for the negative audit');
const context=execFileSync('docker',['context','show'],{encoding:'utf8'}).trim();
const endpoint=JSON.parse(execFileSync('docker',['context','inspect',context,'--format','{{json .Endpoints.docker.Host}}'],{encoding:'utf8'}));
assert.match(endpoint,/^(?:npipe:\/\/|unix:\/\/)/,'Only a local Docker engine; never an SSH/TCP hosting context');
const project='assist-private-proof-'+randomBytes(6).toString('hex');
const listener=createServer().listen(0,'127.0.0.1');await once(listener,'listening');const port=listener.address().port;await new Promise(r=>listener.close(r));
await mkdir('.artifacts/private-staging',{recursive:true});const folder=await mkdtemp(path.resolve('.artifacts/private-staging/run-'));
const env={...process.env,ASSIST_PRIVATE_IMAGE:project+':'+commit.slice(0,12),ASSIST_PRIVATE_COMMIT:commit,ASSIST_PRIVATE_TREE:tree,ASSIST_PRIVATE_PORT:String(port)};
const docker=(args)=>execFileSync('docker',['--context',context,...args],{env,encoding:'utf8',maxBuffer:32*1024*1024,timeout:args.includes('build')?900000:120000});
const compose=(...args)=>docker(['compose','--project-name',project,'--file','compose.private-staging.yaml',...args]);
let started=false,rollbackTag;
try{
 const configuration=compose('config');await writeFile(path.join(folder,'compose.txt'),configuration);
 await writeFile(path.join(folder,'build.txt'),compose('build'));
 started=true;compose('up','--detach','--no-build');
 const origin='http://127.0.0.1:'+port;
 let health;for(let n=0;n<80;n++){try{const r=await fetch(origin+'/health',{signal:AbortSignal.timeout(2000)});if(r.ok){health=await r.json();break;}}catch{}await new Promise(r=>setTimeout(r,250));}
 assert.ok(health,'Staging HTTP health unavailable; inspect isolated container diagnostics');
 assert.match(health?.node?.version??'',/^v24\./);
 const container=compose('ps','--quiet','web').trim();
 const rollback=await captureRollback({docker,container,directory:path.join(folder,'rollback'),privateProject:project});
 rollbackTag=rollback.rollbackTag;
 const release=await auditRelease(origin,commit);
 await assert.rejects(auditRelease(origin,parent),/different commit/);
 assert.equal((await(await fetch(origin+'/api/chat/config')).json()).enabled,false);
 assert.match(await(await fetch(origin+'/contact')).text(),/name="intake-mode" content="disabled"/);
 assert.equal((await fetch(origin+'/staff/requests')).status,404);
 assert.equal((await fetch(origin+'/sitemap.xml')).status,503);
 assert.match((await fetch(origin+'/')).headers.get('x-robots-tag')??'',/noindex/);
 const record={sourceCommit:commit,sourceTree:tree,clean:true,node:health.node.version,release,rollbackRehearsal:{image:rollback.image,archiveSha256:rollback.archiveSha256,archiveBytes:rollback.archiveBytes,archiveLoadVerified:true,originalStillRunning:true,scope:'isolated-rehearsal-not-production-capture'},wrongCommitRejected:true,chatEnabled:false,indexing:false,intakeEnabled:false,privateStaffEnabled:false,externalMessages:0,productionTouched:false,pass:true};
 await writeFile(path.join(folder,'result.json'),JSON.stringify(record,null,2)+'\n');console.log(JSON.stringify({...record,evidenceDirectory:folder}));
}catch(error){
 if(started){try{const logs=compose('logs','--no-color');await writeFile(path.join(folder,'container.log'),logs);console.error(logs);}catch{}}
 throw error;
}finally{if(started)compose('down','--remove-orphans');if(rollbackTag)docker(['image','rm',rollbackTag]);}
