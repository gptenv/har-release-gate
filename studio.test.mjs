import test from 'node:test';
import assert from 'node:assert/strict';
import {analyze,pack} from './core.mjs';
import worker from './worker.mjs';
const har=(time,status=200,url='https://example.com/path?secret=secret')=>({log:{entries:[{request:{method:'GET',url,headers:[{name:'Authorization',value:'secret'}]},response:{status,bodySize:100},time}]}});
test('detects timing regressions without exporting secrets',async()=>{
 const r=await analyze({baseline:[har(100)],candidate:[har(400)]});
 assert.equal(r.gate,'review');assert.equal(r.rows[0].state,'slower');assert.ok(!JSON.stringify(r).includes('secret'));assert.ok(!JSON.stringify(r).includes('example.com'));
});
test('detects errors, rejects limits and exports',async()=>{
 const input={baseline:[har(100)],candidate:[har(100,500)]};
 assert.equal((await analyze(input)).rows[0].state,'error-increase');assert.ok((await pack(input)).zipBase64);
 await assert.rejects(()=>analyze({...input,baseline:[]}));
 const r=await worker.fetch(new Request('https://example.com/v1/preview',{method:'POST',body:JSON.stringify(input)}));assert.equal(r.status,200);
});
test('known endpoint lookup matches report without query data',async()=>{
 const {endpointId}=await import('./core.mjs');
 const r=await analyze({baseline:[har(100)],candidate:[har(100)]});
 assert.equal(await endpointId('GET','https://example.com/path?other=1'),r.rows[0].id);
 assert.equal((await analyze({baseline:[{log:{entries:[]}}],candidate:[{log:{entries:[]}}]})).gate,'review');
});
