import {describeHand,describePose,GestureController} from './gestures.js';
import {TrackingHealth} from './tracking-health.js';
export class Vision{
 constructor(video,canvas,onUpdate,onStatus){this.video=video;this.canvas=canvas;this.ctx=canvas.getContext('2d');this.onUpdate=onUpdate;this.onStatus=onStatus;this.gestures=new GestureController();this.health=new TrackingHealth();this.busy=false;this.enabled=false;this.lastFrame=-1;this.lastResult=0;this.calibrating=false;this.ms=0;this.generation=0;}
 async start(){
  this.stop();const generation=++this.generation;
  if(!navigator.mediaDevices?.getUserMedia)throw Error('Camera access requires HTTPS and a browser with webcam support. Keyboard controls are available.');
  this.onStatus('Requesting camera permission…');
  const stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},frameRate:{ideal:24,max:30}},audio:false});
  if(generation!==this.generation){stream.getTracks().forEach(t=>t.stop());return;}
  this.stream=stream;this.video.srcObject=stream;await this.video.play();if(generation!==this.generation)return;
  this.canvas.width=640;this.canvas.height=480;this.gestures.reset();this.health.reset(performance.now());this.calibrating=true;this.enabled=true;
  this.onStatus('Loading self-hosted hand and pose models…');
  // MediaPipe's WASM loader uses importScripts, which requires a classic worker.
  this.worker=new Worker('/vision-worker.js');
  this.worker.onerror=()=>this.fail('Vision worker could not start. Try a current Chrome or Edge browser, or use keyboard controls.');
  this.worker.onmessage=({data})=>{
   if(data.type==='ready'){this.onStatus('Models ready. Hold your pointing hand comfortably near your chest. Legs are optional.');this.loop();}
   if(data.type==='error')this.fail('Local tracking failed: '+data.message);
   if(data.type==='result'){
    this.busy=false;this.lastResult=performance.now();this.ms=data.ms;
    const freshPacket=this.lastResult-data.time<=1500,hands=freshPacket?data.hands.map((h,i)=>describeHand(h,data.handScores[i],data.handLabels?.[i])).filter(Boolean):[],pose=!freshPacket||this.lastResult-(data.poseTime??data.time)>750?null:describePose(data.pose,data.world);
    this.draw(data.hands,data.pose);
    if(this.calibrating){const c=this.gestures.calibrate(hands,pose,this.lastResult);this.onUpdate({calibration:c,tracked:false,confidence:hands[0]?.score||0});if(c.ready){this.calibrating=false;this.health.reset(this.lastResult);}}
    else{const state={...this.gestures.update(hands,pose,this.lastResult),sourceAt:data.time,bodyAt:pose?(data.poseTime??data.time):-Infinity};this.health.observe(state,this.lastResult);this.onUpdate(state);}
   }
  };
  this.worker.postMessage({type:'init'});
  stream.getVideoTracks()[0].addEventListener('ended',()=>this.fail('Camera disconnected. Use Recalibrate to reconnect.'));
 }
 async loop(){
  if(!this.enabled)return;
  if(!this.busy&&!document.hidden&&this.video.readyState>=2&&this.lastFrame!==this.video.currentTime){
   this.busy=true;this.lastFrame=this.video.currentTime;
   try{const worker=this.worker,frame=await createImageBitmap(this.video,{resizeWidth:480,resizeHeight:360,resizeQuality:'low'});if(!this.enabled||worker!==this.worker){frame.close();return;}worker.postMessage({type:'frame',frame,time:performance.now()},[frame]);}catch(e){this.fail('Camera frame unavailable: '+e.message);return;}
  }
  this.timeout=setTimeout(()=>this.loop(),24);
 }
 draw(hands,pose){
  const ctx=this.ctx,w=this.canvas.width,h=this.canvas.height;ctx.clearRect(0,0,w,h);ctx.strokeStyle='#d6edb1';ctx.fillStyle='#e4f2c5';ctx.lineWidth=2;
  const line=(p,a,b)=>{if(!p[a]||!p[b])return;ctx.beginPath();ctx.moveTo(p[a].x*w,p[a].y*h);ctx.lineTo(p[b].x*w,p[b].y*h);ctx.stroke();};
  for(const p of hands){for(const chain of [[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[0,17]])for(let i=1;i<chain.length;i++)line(p,chain[i-1],chain[i]);for(const a of p){ctx.beginPath();ctx.arc(a.x*w,a.y*h,3,0,7);ctx.fill();}}
  if(pose)for(const [a,b] of [[11,12],[11,23],[12,24],[23,24],[23,25],[24,26],[25,27],[26,28]])line(pose,a,b);
 }
 fail(message){this.onUpdate({tracked:false});this.onStatus(message,true);this.stop();}
 sample(now){return this.health.read(now,this.enabled);}
 stop(){this.enabled=false;this.generation++;clearTimeout(this.timeout);this.worker?.terminate();this.worker=null;this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;this.video.srcObject=null;this.busy=false;this.lastFrame=-1;this.lastResult=0;}
}
