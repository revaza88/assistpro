// Uses the same isolated test credentials as test-staff-lookup.mjs. Not real SSO.
const origin=new URL(process.env.TEST_STAFF_ORIGIN??'http://127.0.0.1:5142');
if(!['127.0.0.1','localhost','[::1]'].includes(origin.hostname)||origin.pathname!=='/'||origin.search||origin.hash||origin.username||origin.password)throw Error('Only a loopback origin is permitted');
const token=process.env.TEST_STAFF_TOKEN;if(!/^[a-f0-9]{64}$/.test(token??''))throw Error('Set isolated TEST_STAFF_TOKEN');
const [action,id,confirmation,...extra]=process.argv.slice(2);
if(extra.length||!['list','accept'].includes(action)||action==='list'&&id||action==='accept'&&(!/^[1-9]\d{0,8}$/.test(id??'')||confirmation!=='--confirm'))throw Error('Use: list OR accept <id> --confirm (only after reviewing the record)');
const response=await fetch(origin.origin+(action==='list'?'/api/test-staff/queue':`/api/test-staff/requests/${id}/accept`),{method:action==='list'?'GET':'POST',headers:{Authorization:'Bearer '+token,...(action==='accept'?{'Content-Type':'application/json'}:{})},...(action==='accept'?{body:JSON.stringify({confirmed:true})}:{}),signal:AbortSignal.timeout(5000)});
if(!response.ok){console.error('Local test action failed: HTTP '+response.status);process.exitCode=1;}else console.log(JSON.stringify(await response.json(),null,2));
