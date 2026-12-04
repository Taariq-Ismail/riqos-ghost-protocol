import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const origin=process.env.QA_URL||'http://127.0.0.1:5173',checks=[],errors=[];
const browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:800,height:600}});p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{
  const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){const c=original.call(this,type,...args);if(c&&/^webgl/.test(type))for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])c[name]=()=>{};return c;};
  class MockSpeech{constructor(){window.speechFixture=this;}start(){this.onstart?.();}stop(){this.stopped=true;this.onend?.();}emit(text){this.onresult?.({resultIndex:0,results:[{0:{transcript:text},isFinal:true}]});}}
  window.SpeechRecognition=MockSpeech;
  const raf=requestAnimationFrame;let logical=0;window.requestAnimationFrame=callback=>raf(ts=>{logical=window.fastSimulation?Math.max(logical,ts)+50:ts;callback(logical);});
 });
 await p.goto(origin+'/?qa=1');await p.waitForFunction(()=>window.ghostDiagnostics?.().ready,null,{timeout:60000});await p.locator('#keyboard-start').click();await p.keyboard.press('Space');await p.waitForFunction(()=>ghostDiagnostics().game.ammo<12);await p.locator('#menu-button').click();assert.ok(await p.locator('#voice-button').isDisabled());await p.locator('#voice-consent').check();await p.locator('#voice-button').click();await p.locator('#manual-close').click();await p.waitForTimeout(1200);await p.evaluate(()=>speechFixture.emit('reload'));await p.waitForFunction(()=>ghostDiagnostics().game.ammo===12,null,{timeout:15000});checks.push('Voice requires explicit opt-in; mocked final reload command routes to timed inventory reload');
 await p.waitForTimeout(1200);await p.evaluate(()=>speechFixture.emit('night vision'));await p.waitForFunction(()=>ghostDiagnostics().night);await p.locator('#menu-button').click();await p.locator('#voice-consent').uncheck();assert.equal(await p.evaluate(()=>speechFixture.stopped),true);await p.locator('#manual-close').click();checks.push('Mocked night-vision command toggles optics; withdrawing consent stops recognition');
 await p.evaluate(()=>window.fastSimulation=true);await p.locator('#gameover').waitFor({state:'visible',timeout:45000});const over=await p.evaluate(()=>ghostDiagnostics());assert.equal(over.game.over,true);assert.equal(over.game.health,0);const best=await p.evaluate(()=>JSON.parse(localStorage.getItem('riqos-ghost-best-v1')));assert.ok(best.time>0);checks.push('Real sentry AI and projectiles produce game over; results and personal best persist');
 await p.locator('#restart').click();assert.equal(await p.locator('#gameover').isVisible(),false);const restart=await p.evaluate(()=>ghostDiagnostics());assert.equal(restart.game.health,100);assert.equal(restart.game.score,0);assert.equal(restart.game.ammo,12);assert.equal(restart.game.over,false);checks.push('Instant redeployment resets health, score, inventory and game-over state');assert.deepEqual(errors,[]);
 await mkdir('reports',{recursive:true});await writeFile('reports/lifecycle-browser-qa.json',JSON.stringify({origin,passed:true,fixture:'GL draw calls are stubbed, voice is mocked, and only the game-over phase advances simulation frames faster. No claim of real speech recognition or measured GPU speed.',checks,errors},null,2));console.log(JSON.stringify({passed:true,checks,errors},null,2));
}finally{await browser.close();}
