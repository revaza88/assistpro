// Observe the existing, unchanged LHCI collect command. No warmup or retry.
// Aggregate OS counters only: no process lists, environment secrets or user text.
import {spawn} from 'node:child_process';
import {cpus,freemem,totalmem,loadavg,platform} from 'node:os';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const samples=[];
const read=async file=>readFile(file,'utf8').catch(()=>null);
async function sample(){
 const cpu=cpus().reduce((out,c)=>{for(const [key,value] of Object.entries(c.times))out[key]=(out[key]??0)+value;return out;},{});
 samples.push({at:new Date().toISOString(),freeMemoryBytes:freemem(),totalMemoryBytes:totalmem(),loadAverage:loadavg(),cpuMs:cpu,
  cpuPressure:await read('/proc/pressure/cpu'),memoryPressure:await read('/proc/pressure/memory'),
  cgroupCpuStat:await read('/sys/fs/cgroup/cpu.stat'),cgroupMemoryCurrent:await read('/sys/fs/cgroup/memory.current'),cgroupMemoryMax:await read('/sys/fs/cgroup/memory.max')});
}
await mkdir('.artifacts',{recursive:true});await sample();
let pending=Promise.resolve();const timer=setInterval(()=>{pending=pending.then(sample);},2000);
const child=spawn(process.execPath,['node_modules/@lhci/cli/src/cli.js','collect','--config=lighthouserc.cjs'],{stdio:'inherit',env:process.env});
let failure;
const result=await new Promise(resolve=>{child.once('error',error=>{failure=error.message;resolve({code:null,signal:null});});child.once('exit',(code,signal)=>resolve({code,signal}));});
clearInterval(timer);await pending;await sample();
await writeFile('.artifacts/lighthouse-environment.json',JSON.stringify({schemaVersion:1,platform:platform(),node:process.version,command:'unchanged LHCI collect --config=lighthouserc.cjs',warmup:false,retries:0,result,failure,samples},null,2)+'\n');
process.exitCode=result.code===0?0:1;
