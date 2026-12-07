// Disposable synthetic dumps only. GnuPG, not a custom encryption format.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {randomBytes,createHash} from 'node:crypto';
import {mkdir,readFile,writeFile,rm,realpath} from 'node:fs/promises';
import path from 'node:path';
export async function encryptedFixtureRoundTrip(dump,directory){
 const root=path.resolve('.artifacts/postgres-pilot');const folder=path.resolve(directory);
 assert.ok(folder.startsWith(root+path.sep),'Only the existing disposable PostgreSQL QA folder is allowed');
 assert.ok((await realpath(folder)).startsWith((await realpath(root))+path.sep),'Symlinks must not escape the disposable QA root');
 assert.ok(Buffer.isBuffer(dump)&&dump.length>0&&dump.length<16*1024*1024);
 const home=path.join(folder,'gpg');await mkdir(home,{mode:0o700});
 const plain=path.join(folder,'synthetic-encryption-input.dump'),cipher=path.join(folder,'synthetic-staff.dump.gpg'),copied=path.join(folder,'recovery-copy.gpg');
 const secret=randomBytes(32).toString('hex');
 const args=['--no-options','--homedir',home,'--batch','--yes','--pinentry-mode','loopback','--passphrase-fd','0','--no-symkey-cache'];
 const gpg=(extra,key=secret)=>execFileSync('gpg',[...args,...extra],{input:key+'\n',stdio:['pipe','pipe','pipe'],maxBuffer:20*1024*1024,timeout:30000});
 const sha=b=>createHash('sha256').update(b).digest('hex');const started=Date.now();
 try{
  await writeFile(plain,dump,{mode:0o600});
  gpg(['--cipher-algo','AES256','--compress-algo','none','--output',cipher,'--symmetric',plain]);
  const encrypted=await readFile(cipher);await writeFile(copied,encrypted,{mode:0o600});
  assert.equal(sha(await readFile(copied)),sha(encrypted));
  assert.throws(()=>gpg(['--decrypt',copied],randomBytes(32).toString('hex')));
  const damaged=Buffer.from(encrypted);damaged[damaged.length-1]^=1;
  await writeFile(copied,damaged);assert.throws(()=>gpg(['--decrypt',copied]));
  await writeFile(copied,encrypted);const restored=gpg(['--decrypt',copied]);assert.deepEqual(restored,dump);
  return {dump:restored,evidence:{tool:'GnuPG/AES256',ciphertextSha256:sha(encrypted),plaintextSha256:sha(dump),ciphertextBytes:encrypted.length,roundTripMs:Date.now()-started,wrongKeyRejected:true,tamperingRejected:true,transport:'same-host-copy-fixture',otherHostTested:false,productionTouched:false}};
 }finally{
  // Kill only this disposable home agent. Never touch the user's GPG home.
  try{execFileSync('gpgconf',['--homedir',home,'--kill','gpg-agent'],{stdio:'ignore',timeout:5000});}catch{}
  await rm(plain,{force:true});await rm(home,{recursive:true,force:true});
 }
}
