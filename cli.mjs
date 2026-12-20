#!/usr/bin/env node
import {readFile,writeFile,stat} from 'node:fs/promises';
import {pack,endpointId} from './core.mjs';
const args=process.argv.slice(2);
try{
 if(args[0]==='id'&&args.length===3){console.log(await endpointId(args[1],args[2]))}
 else{
  if(args.length<2||args.length>3)throw Error('Usage: node cli.mjs baseline.har candidate.har [evidence.zip] | node cli.mjs id METHOD URL');
  let size=0;const captures=[];
  for(const path of args.slice(0,2)){const s=await stat(path);size+=s.size;if(size>2097152)throw Error('Combined input exceeds 2 MiB');captures.push(JSON.parse(await readFile(path,'utf8')))}
  const r=await pack({baseline:[captures[0]],candidate:[captures[1]]},2);
  if(args[2])await writeFile(args[2],Buffer.from(r.zipBase64,'base64'),{flag:'wx'});
  console.log(JSON.stringify(r.report,null,2));if(r.report.gate!=='pass')process.exitCode=2;
 }
}catch(e){console.error(e.message);process.exitCode=1}
