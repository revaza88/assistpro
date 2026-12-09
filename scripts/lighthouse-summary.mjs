import {readdir,readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {summarizeLighthouse} from './lib/lighthouse-summary.mjs';
const folder=path.resolve(process.argv[2]??'.lighthouseci');
const names=(await readdir(folder).catch(error=>{if(error.code==='ENOENT')return [];throw error;})).filter(name=>/^lhr-.*\.json$/.test(name)).sort();
await mkdir('.artifacts',{recursive:true});
if(!names.length){await writeFile('.artifacts/performance-summary.json',JSON.stringify({status:'not-measured',reason:'No Lighthouse reports; inspect earlier failed/skipped steps'})+'\n');console.log('No Lighthouse reports; not a performance pass');}
else{
 const reports=await Promise.all(names.map(async file=>{const bytes=await readFile(path.join(folder,file));return {file,sha256:createHash('sha256').update(bytes).digest('hex'),report:JSON.parse(bytes.toString('utf8'))};}));
 const result=summarizeLighthouse(reports);await writeFile('.artifacts/performance-summary.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}
