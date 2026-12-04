// Pure landmark interpretation. No camera access, network, or game state here.
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z||0)-(b.z||0));
function straight(h,a,b,c){const u=[h[a].x-h[b].x,h[a].y-h[b].y,(h[a].z||0)-(h[b].z||0)],v=[h[c].x-h[b].x,h[c].y-h[b].y,(h[c].z||0)-(h[b].z||0)];return Math.acos(clamp(u.reduce((s,x,i)=>s+x*v[i],0)/(Math.hypot(...u)*Math.hypot(...v)||1),-1,1))/Math.PI;}
export function describeHand(landmarks,score=0){
 if(!landmarks||landmarks.length!==21||score<.72||landmarks.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))return null;
 const fingers=[straight(landmarks,1,2,4),straight(landmarks,5,6,8),straight(landmarks,9,10,12),straight(landmarks,13,14,16),straight(landmarks,17,18,20)];
 const size=dist(landmarks[0],landmarks[9]);if(size<.035)return null;
 const thumbOut=dist(landmarks[4],landmarks[5])>size*.55;
 const grip=fingers.slice(2).every(v=>v<.67);
 return {landmarks,score,fingers,grip,point:grip&&thumbOut,open:fingers.slice(1).every(v=>v>.79)&&thumbOut,curl:fingers[1]<.58,extended:fingers[1]>.78,wrist:landmarks[0],aim:landmarks[5]};
}
export function describePose(p,world){
 if(!p||p.length!==33||[11,12,23,24,25,26].some(i=>(p[i].visibility??0)<.65))return null;
 const width=Math.hypot(p[11].x-p[12].x,p[11].y-p[12].y),torso=((p[23].y+p[24].y)-(p[11].y+p[12].y))/2;
 if(width<.07||torso<.08)return null;
 const w=world||p,dx=w[12].x-w[11].x,dz=(w[12].z||0)-(w[11].z||0);
 return {width,torso,hip:(p[23].y+p[24].y)/2,shoulder:(p[11].y+p[12].y)/2,yaw:Math.atan2(dz,Math.abs(dx)),knee:(p[25].y-p[26].y)/torso,score:Math.min(...[11,12,23,24,25,26].map(i=>p[i].visibility)),landmarks:p};
}
export class GestureController{
 constructor(){this.reset();}
 reset(){this.baseline=null;this.samples=[];this.lastSeen=-Infinity;this.stableSince=null;this.candidate='';this.candidateSince=0;this.equipped='pistol';this.fireArmed=false;this.wasCurl=false;this.lastShot=-Infinity;this.lastShield=-Infinity;this.palmSince=null;this.lastKneeSide=0;this.lastStep=-Infinity;this.stepCount=0;this.smooth={x:0,y:0,turn:0};}
 calibrate(hands,pose,now){
  if(!pose||!hands.length){this.samples=[];return {progress:0,ready:false};}
  if(this.samples.length&&Math.abs(pose.hip-this.samples.at(-1).hip)>.035)this.samples=[];
  this.samples.push({...pose,aimX:hands[0].aim.x,aimY:hands[0].aim.y,time:now});this.samples=this.samples.filter(s=>now-s.time<=5000);
  const elapsed=now-this.samples[0].time,ready=elapsed>=3000&&this.samples.length>=12;
  if(ready){const mean=k=>this.samples.reduce((s,p)=>s+p[k],0)/this.samples.length;this.baseline={hip:mean('hip'),shoulder:mean('shoulder'),yaw:mean('yaw'),width:mean('width'),torso:mean('torso'),aimX:mean('aimX'),aimY:mean('aimY')};this.stableSince=null;}
  return {progress:clamp(elapsed/3000,0,1),ready};
 }
 update(hands,pose,now){
  const safe={tracked:false,fire:false,shield:false,forward:0,crouch:false,aimX:0,aimY:0,turn:0,weapon:this.equipped,confidence:0};
  if(!this.baseline||!pose||!hands.length){this.stableSince=null;this.fireArmed=false;this.wasCurl=false;this.palmSince=null;this.candidate='';this.stepCount=0;this.lastKneeSide=0;this.lastStep=-Infinity;return safe;}
  if(now-this.lastSeen>300)this.stableSince=null;
  this.lastSeen=now;if(this.stableSince===null)this.stableSince=now;
  if(now-this.stableSince<600)return safe;
  // Select an actual pointing/gripping hand, never whichever detection arrived first.
  const dominant=hands.find(h=>h.point)||hands[0],support=hands.find(h=>h!==dominant),palm=hands.some(h=>h.open);
  const rifle=dominant.point&&support?.grip&&dist(dominant.wrist,support.wrist)<pose.width*2;
  const candidate=dominant.point?(rifle?'rifle':'pistol'):'';
  if(candidate!==this.candidate){this.candidate=candidate;this.candidateSince=now;this.fireArmed=false;}
  const held=!!candidate&&now-this.candidateSince>=450;
  if(held&&this.equipped!==candidate){this.equipped=candidate;this.fireArmed=false;}
  if(held&&dominant.extended){this.fireArmed=true;this.wasCurl=false;}
  const fire=held&&dominant.curl&&this.fireArmed&&!this.wasCurl&&now-this.lastShot>140&&!palm;
  if(fire){this.lastShot=now;this.wasCurl=true;this.fireArmed=false;}
  if(!held)this.fireArmed=false;
  if(palm&&this.palmSince===null)this.palmSince=now;
  if(!palm)this.palmSince=null;
  const shield=palm&&now-this.palmSince>=650&&now-this.lastShield>=14000;
  if(shield)this.lastShield=now;
  const side=pose.knee>.13?1:pose.knee<-.13?-1:0;
  if(side&&side!==this.lastKneeSide&&now-this.lastStep>180){this.stepCount=now-this.lastStep<1000?this.stepCount+1:1;this.lastStep=now;this.lastKneeSide=side;}
  const forward=this.stepCount>=2&&now-this.lastStep<550?1:0;
  const a=.28,dead=v=>Math.abs(v)<.035?0:v,targetX=clamp(dead(this.baseline.aimX-dominant.aim.x)*2.8,-1,1),targetY=clamp(dead(this.baseline.aimY-dominant.aim.y)*2.8,-.8,.8),yaw=pose.yaw-this.baseline.yaw;
  this.smooth.x+=(targetX-this.smooth.x)*a;this.smooth.y+=(targetY-this.smooth.y)*a;this.smooth.turn+=(clamp(Math.abs(yaw)>.13?yaw*1.9:0,-1,1)-this.smooth.turn)*a;
  return {...safe,tracked:true,fire,shield,forward,crouch:pose.hip-this.baseline.hip>this.baseline.torso*.32,aimX:this.smooth.x,aimY:this.smooth.y,turn:this.smooth.turn,weapon:this.equipped,confidence:Math.min(pose.score,...hands.map(h=>h.score)),gesture:palm?'OPEN PALM':held?this.equipped.toUpperCase():'FORM WEAPON GESTURE'};
 }
}
