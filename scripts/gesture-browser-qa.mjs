import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const origin=process.env.QA_URL||'http://127.0.0.1:5173',checks=[],errors=[];
const browser=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
try{
 const realRender=process.env.QA_RENDER==='real',p=await browser.newPage({viewport:{width:realRender?480:800,height:realRender?360:600}});p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(({realRender})=>{
  // This suite isolates gesture-to-game wiring from SwiftShader throughput.
  // Real WebGL rendering and real MediaPipe run in browser-qa.mjs separately.
  const originalContext=HTMLCanvasElement.prototype.getContext;
  if(!realRender)HTMLCanvasElement.prototype.getContext=function(type,...args){const ctx=originalContext.call(this,type,...args);if(ctx&&/^webgl/.test(type))for(const method of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])ctx[method]=()=>{};return ctx;};
  window.fixture={curl:false,lost:false,open:false,support:false,knee:0,hip:0,noBody:true,kneesVisible:false,score:.51,flipLabel:false,delay:realRender?450:40};
  class LandmarkWorker{
   postMessage(data){if(data.type==='init'){setTimeout(()=>this.onmessage?.({data:{type:'ready'}}),10);return;}data.frame.close();const f=window.fixture;
    const hand=(x=.5,curl=f.curl)=>{const h=Array.from({length:21},()=>({x,y:.7,z:0}));h[0]={x,y:.83,z:0};h[1]={x:x-.03,y:.73,z:0};h[2]={x:x-.07,y:.69,z:0};h[3]={x:x-.12,y:.66,z:0};h[4]={x,y:.62,z:0};for(let j=0;j<4;j++){const a=5+j*4,fx=x+(j-1.5)*.028;h[a]={x:fx,y:.66,z:0};h[a+1]={x:fx,y:.55,z:0};h[a+2]={x:fx,y:.49,z:0};h[a+3]={x:fx,y:(j===0?!curl:f.open)?.40:.68,z:0};}if(f.open)h[4].x=x-.19;return h;};
    const pose=Array.from({length:33},()=>({x:.5,y:.5,z:0,visibility:.96}));pose[11].x=.375;pose[12].x=.625;pose[11].y=pose[12].y=.3+f.hip;pose[23].y=pose[24].y=.6+f.hip;pose[25].y=.8+f.knee*.03;pose[26].y=.8-f.knee*.03;
    if(!f.kneesVisible)pose[25].visibility=pose[26].visibility=.1;
    const packet={type:'result',time:data.time,hands:f.lost?[]:[hand(),...(f.support?[hand(.6,true)]:[])],handScores:[f.score,.51],handLabels:[f.flipLabel?'Left':'Right','Left'],pose:f.lost||f.noBody?undefined:pose,world:pose,ms:f.delay};setTimeout(()=>{if(!this.ended)this.onmessage?.({data:packet});},f.delay);
   }
   terminate(){this.ended=true;}
  }
  window.Worker=LandmarkWorker;
 },{realRender});
 await p.goto(origin+'/?qa=1');await p.waitForFunction(()=>window.ghostDiagnostics?.().ready,null,{timeout:60000});await p.locator('#camera-start').click();assert.ok(await p.locator('#calibration-preview #tracking-panel').isVisible());await p.waitForFunction(()=>!document.querySelector('#calibration-deploy').disabled,null,{timeout:30000});assert.equal((await p.evaluate(()=>ghostDiagnostics())).vision.calibrated,true);await p.locator('#calibration-deploy').click();await p.waitForFunction(()=>ghostDiagnostics().tracking.armed&&ghostDiagnostics().game.active,null,{timeout:15000});assert.equal(await p.evaluate(()=>ghostDiagnostics().tracking.bodyTracked),false);checks.push('Hands-only calibration with uncertain handedness and a relaxed thumb; visible calibration preview');
 await p.evaluate(()=>fixture.score=.96);await p.waitForTimeout(realRender?1100:150);await p.evaluate(()=>{fixture.flipLabel=true;fixture.curl=true});await p.waitForFunction(()=>ghostDiagnostics().game.ammo<12,null,{timeout:15000});const ammo=await p.evaluate(()=>ghostDiagnostics().game.ammo);await p.waitForTimeout(700);assert.equal(await p.evaluate(()=>ghostDiagnostics().game.ammo),ammo);checks.push('Index curl survives a left/right classification flip and fires once; held curl cannot repeatedly fire');
 await p.evaluate(()=>{fixture.noBody=false;fixture.curl=false;fixture.score=.51});await p.waitForFunction(()=>ghostDiagnostics().tracking.armed&&ghostDiagnostics().tracking.bodyTracked);await p.evaluate(()=>fixture.curl=true);await p.waitForFunction(a=>ghostDiagnostics().game.ammo<a,ammo,{timeout:15000});const secondAmmo=await p.evaluate(()=>ghostDiagnostics().game.ammo);assert.equal(await p.evaluate(()=>ghostDiagnostics().tracking.legsTracked),false);checks.push('Occluded knees preserve body-independent aiming and firing');
 await p.evaluate(()=>fixture.lost=true);await p.waitForFunction(()=>!ghostDiagnostics().tracking.tracked);await p.waitForFunction(()=>!ghostDiagnostics().game.active);const lost=await p.evaluate(()=>ghostDiagnostics().game);await p.waitForTimeout(1100);const after=await p.evaluate(()=>ghostDiagnostics().game);assert.equal(after.time,lost.time);assert.equal(after.ammo,lost.ammo);assert.equal(after.z,lost.z);assert.ok(await p.locator('#tracking-alert').isVisible());checks.push('True hand loss stops actions; sustained loss shows the compact warning');
 await p.evaluate(()=>fixture.lost=false);await p.waitForFunction(()=>ghostDiagnostics().tracking.tracked);await p.waitForTimeout(700);assert.equal(await p.evaluate(()=>ghostDiagnostics().game.ammo),secondAmmo);await p.evaluate(()=>fixture.curl=false);await p.waitForFunction(()=>ghostDiagnostics().tracking.armed);await p.evaluate(()=>fixture.curl=true);await p.waitForFunction(a=>ghostDiagnostics().game.ammo<a,secondAmmo,{timeout:15000});checks.push('Immediate aiming recovery; held curl cannot shoot until index deliberately re-extends');
 await p.evaluate(()=>{fixture.curl=false;fixture.support=true});await p.waitForFunction(()=>ghostDiagnostics().game.weapon==='rifle',null,{timeout:15000});checks.push('Two-hand packet equips rifle through dwell');
 await p.evaluate(()=>{fixture.support=false;fixture.open=true});await p.waitForFunction(()=>ghostDiagnostics().game.shield,null,{timeout:15000});checks.push('Open palm deploys temporary shield');
 await p.evaluate(()=>{fixture.open=false;fixture.hip=.13});await p.waitForFunction(()=>ghostDiagnostics().game.y<1.3,null,{timeout:15000});checks.push('Calibrated hip lowering crouches');
 assert.deepEqual(errors,[]);if(realRender)checks.push('Actual WebGL drawing stays enabled through calibration and firing with 450ms delayed landmark packets');await mkdir('reports',{recursive:true});await writeFile('reports/gesture-browser-qa.json',JSON.stringify({origin,passed:true,realRender,fixture:realRender?'Synthetic landmark packets delayed 450ms, real unmodified WebGL drawing. Separate real MediaPipe startup check: browser-qa.json.':'Synthetic landmark packets with stubbed GL draws. Separate real WebGL and MediaPipe check: browser-qa.json.',checks,errors},null,2));console.log(JSON.stringify({passed:true,realRender,checks,errors},null,2));
}finally{await browser.close();}
