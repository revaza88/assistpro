import assert from 'node:assert/strict';
import {mkdir,writeFile,stat,chmod} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {createHash,randomBytes} from 'node:crypto';
import path from 'node:path';

// docker must address the already-authorized LOCAL engine. Never prints env/spec.
// All records include the original exact image ID, not just a mutable :latest tag.
export async function captureRollback({docker,container,directory,service,privateProject}){
 assert.match(container,/^[a-f0-9]{12,64}$/);
 assert.ok((service==='assistpro-xd6gmn'&&!privateProject)||(!service&&/^assist-private-proof-[a-f0-9]{12}$/.test(privateProject??'')),'Only ASSIST or its disposable QA project');
 const [original]=JSON.parse(docker(['inspect',container]));
 const labels=original.Config.Labels??{};
 assert.equal(original.State.Running,true);
 assert.equal(service?labels['com.docker.swarm.service.name']:labels['com.docker.compose.project'],service??privateProject,'Wrong service/project');
 assert.match(original.Image,/^sha256:[a-f0-9]{64}$/);
 const originalImage=JSON.parse(docker(['image','inspect',original.Image]));
 const serviceSpec=service?JSON.parse(docker(['service','inspect',service])):null;
 await mkdir(directory,{mode:0o700});
 const tag='assistpro-rollback:'+randomBytes(12).toString('hex');
 const archive=path.join(directory,'image.tar');
 // Restrict capture files before Docker writes their contents. Never overwrite.
 await writeFile(archive,'',{mode:0o600,flag:'wx'});
 await writeFile(path.join(directory,'protected-config.json'),JSON.stringify({container:original,image:originalImage,service:serviceSpec}),{mode:0o600,flag:'wx'});
 docker(['image','tag',original.Image,tag]);
 docker(['image','save','--output',archive,tag]);
 await chmod(archive,0o600);
 const hash=createHash('sha256');for await(const bytes of createReadStream(archive))hash.update(bytes);
 const archiveSha256=hash.digest('hex'),archiveBytes=(await stat(archive)).size;
 assert.ok(archiveBytes>0);
 // Prove the saved archive is loadable; only the newly-owned rollback tag is used.
 docker(['image','load','--input',archive]);
 const [loaded]=JSON.parse(docker(['image','inspect',tag]));assert.equal(loaded.Id,original.Image);
 const [after]=JSON.parse(docker(['inspect',container]));assert.equal(after.State.Running,true);assert.equal(after.Image,original.Image);
 if(service){const current=JSON.parse(docker(['service','inspect',service]));assert.deepEqual(current[0].Version,serviceSpec[0].Version,'Service changed during capture; inspect before release');}
 const result={schemaVersion:1,scope:service?'production-capture-only':'isolated-rehearsal',container,image:original.Image,rollbackTag:tag,archiveSha256,archiveBytes,archiveLoadVerified:true,originalStillRunning:true,configuration:'protected-config.json (may contain secrets; never upload)',directory,productionChanged:false,capturedAt:new Date().toISOString()};
 await writeFile(path.join(directory,'receipt.json'),JSON.stringify(result,null,2)+'\n',{mode:0o600,flag:'wx'});
 return result;
}
