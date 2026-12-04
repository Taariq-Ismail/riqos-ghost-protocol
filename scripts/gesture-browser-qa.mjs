import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const origin=process.env.QA_URL||'http://127.0.0.1:5173',checks=[],errors=[];
const browser=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
try{
 const p=await browser.newPage({viewport:{width:800,height:600}});p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{
  // This suite isolates gesture-to-game wiring from SwiftShader throughput.
  // Real WebGL rendering and real MediaPipe run in browser-qa.mjs separately.
  const originalContext=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,...args){const ctx=originalContext.call(this,type,...args);if(ctx&&/^webgl/.test(type))for(const method of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])ctx[method]=()=>{};return ctx;};
  window.fixture={curl:false,lost:false,open:false,support:false,knee:0,hip:0};
  class LandmarkWorker{
   postMessage(data){if(data.type==='init'){setTimeout(()=>this.onmessage?.({data:{type:'ready'}}),10);return;}data.frame.close();const f=window.fixture;
    const hand=(x=.5)=>{const h=Array.from({length:21},()=>({x,y:.7,z:0}));h[0]={x,y:.83,z:0};h[1]={x:x-.03,y:.73,z:0};h[2]={x:x-.07,y:.69,z:0};h[3]={x:x-.12,y:.66,z:0};h[4]={x:x-.19,y:.62,z:0};for(let j=0;j<4;j++){const a=5+j*4,fx=x+(j-1.5)*.028;h[a]={x:fx,y:.66,z:0};h[a+1]={x:fx,y:.55,z:0};h[a+2]={x:fx,y:.49,z:0};h[a+3]={x:fx,y:(j===0?!f.curl:f.open)?.40:.68,z:0};}return h;};
    const pose=Array.from({length:33},()=>({x:.5,y:.5,z:0,visibility:.96}));pose[11].x=.375;pose[12].x=.625;pose[11].y=pose[12].y=.3+f.hip;pose[23].y=pose[24].y=.6+f.hip;pose[25].y=.8+f.knee*.03;pose[26].y=.8-f.knee*.03;
    const packet={type:'result',time:data.time,hands:f.lost?[]:[hand(),...(f.support?[hand(.6)]:[])],handScores:[.96,.95],pose:f.lost?undefined:pose,world:pose,ms:5};setTimeout(()=>{if(!this.ended)this.onmessage?.({data:packet});},10);
   }
   terminate(){this.ended=true;}
  }
  window.Worker=LandmarkWorker;
 });
 await p.goto(origin+'/?qa=1');await p.waitForFunction(()=>window.ghostDiagnostics?.().ready,null,{timeout:60000});await p.locator('#camera-start').click();await p.waitForFunction(()=>!document.querySelector('#calibration-deploy').disabled,null,{timeout:30000});assert.equal((await p.evaluate(()=>ghostDiagnostics())).vision.calibrated,true);await p.locator('#calibration-deploy').click();await p.waitForFunction(()=>ghostDiagnostics().tracking.tracked,null,{timeout:15000});await p.waitForTimeout(700);checks.push('Synthetic full-body calibration, deployment and recovery dwell');
 await p.evaluate(()=>fixture.curl=true);await p.waitForFunction(()=>ghostDiagnostics().game.ammo<12,null,{timeout:15000});const ammo=await p.evaluate(()=>ghostDiagnostics().game.ammo);await p.waitForTimeout(700);assert.equal(await p.evaluate(()=>ghostDiagnostics().game.ammo),ammo);checks.push('Index curl fires once, held curl cannot repeatedly fire');
 await p.evaluate(()=>fixture.lost=true);await p.waitForFunction(()=>!ghostDiagnostics().tracking.tracked);const lost=await p.evaluate(()=>ghostDiagnostics().game);await p.waitForTimeout(800);const after=await p.evaluate(()=>ghostDiagnostics().game);assert.equal(after.time,lost.time);assert.equal(after.ammo,lost.ammo);assert.equal(after.z,lost.z);assert.ok(await p.locator('#tracking-alert').isVisible());checks.push('Tracking loss freezes movement, firing and survival timer');
 await p.evaluate(()=>fixture.lost=false);await p.waitForFunction(()=>ghostDiagnostics().tracking.tracked);await p.waitForTimeout(700);assert.equal(await p.evaluate(()=>ghostDiagnostics().game.ammo),ammo);await p.evaluate(()=>fixture.curl=false);await p.waitForTimeout(350);await p.evaluate(()=>fixture.curl=true);await p.waitForFunction(a=>ghostDiagnostics().game.ammo<a,ammo,{timeout:15000});checks.push('Recovery with held curl cannot fire; deliberate extension re-arms firing');
 await p.evaluate(()=>{fixture.curl=false;fixture.support=true});await p.waitForFunction(()=>ghostDiagnostics().game.weapon==='rifle',null,{timeout:15000});checks.push('Two-hand packet equips rifle through dwell');
 await p.evaluate(()=>{fixture.support=false;fixture.open=true});await p.waitForFunction(()=>ghostDiagnostics().game.shield,null,{timeout:15000});checks.push('Open palm deploys temporary shield');
 await p.evaluate(()=>{fixture.open=false;fixture.hip=.13});await p.waitForFunction(()=>ghostDiagnostics().game.y<1.3,null,{timeout:15000});checks.push('Calibrated hip lowering crouches');
 assert.deepEqual(errors,[]);await mkdir('reports',{recursive:true});await writeFile('reports/gesture-browser-qa.json',JSON.stringify({origin,passed:true,fixture:'Synthetic landmark packets and stubbed GL draw calls isolate gesture-to-game wiring. Separate real WebGL and MediaPipe checks: browser-qa.json.',checks,errors},null,2));console.log(JSON.stringify({passed:true,checks,errors},null,2));
}finally{await browser.close();}
