import {mkdir,writeFile,readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {benchmark,scoreComparison} from './lib/provider-benchmark';
const root=path.resolve('.artifacts/provider-comparison');await mkdir(root,{recursive:true});
if(process.argv[2]==='--score'){
 const file=path.resolve(process.argv[3]??'');if(!file.startsWith(root+path.sep)||(await stat(file)).size>1024*1024)throw Error('Use a bounded synthetic observation file under .artifacts/provider-comparison');
 console.log(JSON.stringify(scoreComparison(JSON.parse(await readFile(file,'utf8'))),null,2));
}else{
 const data=JSON.stringify({schemaVersion:1,mode:'synthetic-evaluation-plan',realCallsAuthorized:false,candidates:['Gemini','OpenAI','Claude'],cases:benchmark},null,2)+'\n';
 await writeFile(path.join(root,'benchmark.json'),data);
 console.log(JSON.stringify({cases:benchmark.length,sha256:createHash('sha256').update(data).digest('hex'),output:path.join(root,'benchmark.json'),externalCalls:0,realResults:'not-run'}));
}
