import {zipSync,strToU8} from 'fflate';
export function to64(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)}
const methods=new Set(['GET','HEAD','POST','PUT','PATCH','DELETE','OPTIONS']);
const percentile=(a,p)=>{if(!a.length)return null;const b=[...a].sort((x,y)=>x-y);return b[Math.max(0,Math.ceil(p*b.length)-1)]};
async function fingerprint(value){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('')}
function canonical(e){
 let u;try{u=new URL(e.request.url)}catch{return null}
 if(!['http:','https:'].includes(u.protocol))return null;
 const method=String(e.request.method??'').toUpperCase();if(!methods.has(method))return null;
 return [method,u.origin+u.pathname];
}
export async function analyze(input,limit=6){
 if(!Array.isArray(input?.baseline)||!Array.isArray(input?.candidate)||!input.baseline.length||!input.candidate.length||input.baseline.length+input.candidate.length>limit)throw Error('Provide baseline and candidate HAR arrays within the run limit');
 if(new TextEncoder().encode(JSON.stringify(input)).length>2097152)throw Error('Batch exceeds 2 MiB');
 const minMs=input.thresholds?.minMs??100,relative=input.thresholds?.relative??0.2;
 if(!Number.isFinite(minMs)||minMs<0||!Number.isFinite(relative)||relative<0||relative>10)throw Error('Invalid thresholds');
 let count=0;const ids=new Map(),skipped={baseline:0,candidate:0};
 async function group(runs,label){
  const groups=new Map();
  for(const har of runs){
   const entries=har?.log?.entries;if(!Array.isArray(entries))throw Error('Expected HAR log.entries');
   count+=entries.length;if(count>4000)throw Error('Batch exceeds 4000 requests');
   for(const e of entries){
    const key=canonical(e??{}),time=e?.time,status=e?.response?.status;
    if(!key||!Number.isFinite(time)||time<0||!Number.isInteger(status)||status<0||status>599){skipped[label]++;continue}
    const raw=JSON.stringify(key);if(!ids.has(raw))ids.set(raw,await fingerprint(raw));
    const id=ids.get(raw);let g=groups.get(id);
    if(!g){g={id,method:key[0],times:[],errors:0,bytes:0};groups.set(id,g)}
    g.times.push(time);if(status===0||status>=400)g.errors++;
    const size=e.response?.bodySize;if(Number.isFinite(size)&&size>0)g.bytes+=size;
   }
  }
  return groups;
 }
 const a=await group(input.baseline,'baseline'),b=await group(input.candidate,'candidate');
 function stats(g){return g?{requests:g.times.length,errors:g.errors,errorRate:g.errors/g.times.length,p50Ms:percentile(g.times,0.5),p95Ms:percentile(g.times,0.95),bodyBytes:g.bytes}:null}
 const rows=[];
 for(const id of new Set([...a.keys(),...b.keys()])){
  const x=a.get(id),y=b.get(id),before=stats(x),after=stats(y);let state=!x?'added':!y?'missing':'stable';
  const delta=before&&after?after.p95Ms-before.p95Ms:null;
  if(after&&after.errorRate>(before?.errorRate??0))state='error-increase';
  else if(delta!==null&&delta>=minMs&&delta>=before.p95Ms*relative)state='slower';
  rows.push({id,method:(x??y).method,state,before,after,p95DeltaMs:delta});
 }
 rows.sort((x,y)=>(y.p95DeltaMs??-Infinity)-(x.p95DeltaMs??-Infinity));
 const failures=rows.filter(r=>['slower','error-increase'].includes(r.state)).length;
 return {version:1,baselineRuns:input.baseline.length,candidateRuns:input.candidate.length,thresholds:{minMs,relative},skipped,gate:failures||!rows.length||rows.some(r=>r.state==='missing')||skipped.baseline||skipped.candidate?'review':'pass',rows,limitations:['Endpoint IDs hash method, origin and path with SHA-256. Query strings and fragments are excluded. Hashes can be guessed from known URLs.','Timings pool requests across captures. Run conditions and sample sizes affect results. Missing endpoints require review.']};
}
export async function pack(input,limit=6){
 const report=await analyze(input,limit);
 const cell=v=>'"'+String(v??'').replaceAll('"','""')+'"';
 const csv=[['endpoint_id','method','state','baseline_p95_ms','candidate_p95_ms','delta_ms'],...report.rows.map(r=>[r.id,r.method,r.state,r.before?.p95Ms,r.after?.p95Ms,r.p95DeltaMs])].map(r=>r.map(cell).join(',')).join('\r\n');
 const summary='# HAR release review\n\nGate: '+report.gate+'\n\nEndpoints: '+report.rows.length+'\n\n'+report.limitations.map(x=>'- '+x).join('\n');
 return {report,zipBase64:to64(zipSync({'report.json':strToU8(JSON.stringify(report,null,2)),'findings.csv':strToU8(csv),'summary.md':strToU8(summary)}))};
}
export async function endpointId(method,url){
 const key=canonical({request:{method,url}});
 if(!key)throw Error('Provide an HTTP URL and supported method');
 return fingerprint(JSON.stringify(key));
}
