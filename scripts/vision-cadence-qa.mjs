import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const origin=process.env.QA_URL||'http://127.0.0.1:5174',browser=await chromium.launch();
try{
 const page=await browser.newPage();await page.goto(origin+'/asset-manifest.json');
 const results=await page.evaluate(()=>new Promise((resolve,reject)=>{
  const worker=new Worker('/vision-worker.js'),frames=[],canvas=new OffscreenCanvas(480,360);canvas.getContext('2d').fillRect(0,0,480,360);
  const timeout=setTimeout(()=>{worker.terminate();reject(Error('Local vision worker timed out'));},45000);
  const send=()=>{const frame=canvas.transferToImageBitmap();worker.postMessage({type:'frame',frame,time:performance.now()},[frame]);};
  worker.onerror=e=>{clearTimeout(timeout);worker.terminate();reject(Error(e.message));};
  worker.onmessage=({data})=>{if(data.type==='ready')send();if(data.type==='error'){clearTimeout(timeout);worker.terminate();reject(Error(data.message));}if(data.type==='result'){frames.push({ms:data.ms,handMs:data.handMs,poseFresh:data.poseFresh,handCount:data.hands.length});if(frames.length<6)setTimeout(send,80);else{clearTimeout(timeout);worker.terminate();resolve(frames);}}};worker.postMessage({type:'init'});
 }));
 assert.deepEqual(results.map(f=>f.poseFresh),[true,false,false,true,false,false]);assert.ok(results.every(f=>f.handMs>0&&f.ms>=f.handMs));
 await mkdir('reports',{recursive:true});await writeFile('reports/vision-cadence-qa.json',JSON.stringify({origin,passed:true,input:'Blank synthetic 480x360 images; real self-hosted MediaPipe WASM and models, no GL stubbing',results},null,2));console.log(JSON.stringify({passed:true,results},null,2));
}finally{await browser.close();}
