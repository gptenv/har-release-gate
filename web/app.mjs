import {pack} from '../core.mjs';
const $=id=>document.getElementById(id);
function act(f){return async()=>{try{await f()}catch(e){$('status').textContent=e.message}}}
function read(){return JSON.parse($('input').value)}
function save(s){const b=Uint8Array.from(atob(s),c=>c.charCodeAt(0)),u=URL.createObjectURL(new Blob([b],{type:'application/zip'}));const a=document.createElement('a');a.href=u;a.download='har-release-evidence.zip';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
const har=time=>({log:{entries:[{request:{method:'GET',url:'https://example.com/api/items?token=synthetic'},response:{status:200,bodySize:1234},time}]}});
$('sample').onclick=()=>{$('input').value=JSON.stringify({baseline:[har(100)],candidate:[har(400)],thresholds:{minMs:100,relative:0.2}},null,2)};
async function load(){try{const v={baseline:[],candidate:[]};let size=0;for(const [id,key] of [['base','baseline'],['candidate','candidate']])for(const f of $(id).files){size+=f.size;if(size>2097152||v.baseline.length+v.candidate.length>=6)throw Error('Batch limit exceeded');v[key].push(JSON.parse(await f.text()))}$('input').value=JSON.stringify(v,null,2)}catch(e){$('status').textContent=e.message}}
$('base').onchange=load;$('candidate').onchange=load;
$('local').onclick=act(async()=>{const v=read();v.baseline=v.baseline.slice(0,1);v.candidate=v.candidate.slice(0,1);const r=await pack(v,2);$('status').textContent=JSON.stringify(r.report,null,2);save(r.zipBase64)});
async function post(path,session){const r=await fetch(path,{method:'POST',headers:{'content-type':'application/json',...(session?{'stripe-checkout-session':session}:{})},body:JSON.stringify(read())});const j=await r.json();if(!r.ok)throw Error(j.error||'Request failed');return j}
$('checkout').onclick=act(async()=>{const r=await post('/v1/checkout');$('pay').href=r.checkoutUrl;$('pay').hidden=false;$('session').value=r.sessionId});
$('verify').onclick=act(async()=>{const r=await post('/v1/stripe-report',$('session').value);save(r.zipBase64)});
$('sample').click();
