// Geometry and control state only: camera capture and rendering live elsewhere.
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z||0)-(b.z||0));
function straight(h,a,b,c){const u=[h[a].x-h[b].x,h[a].y-h[b].y,(h[a].z||0)-(h[b].z||0)],v=[h[c].x-h[b].x,h[c].y-h[b].y,(h[c].z||0)-(h[b].z||0)];return Math.acos(clamp(u.reduce((s,x,i)=>s+x*v[i],0)/(Math.hypot(...u)*Math.hypot(...v)||1),-1,1))/Math.PI;}
export function describeHand(landmarks,score=.5,label=null){
 // Handedness score measures LEFT versus RIGHT, not whether a hand exists.
 // Detection/presence are gated in MediaPipe; ambiguous handedness is usable.
 if(!landmarks||landmarks.length!==21||landmarks.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||!Number.isFinite(p.z??0)))return null;
 const size=dist(landmarks[0],landmarks[9]);if(size<.018)return null;
 const fingers=[straight(landmarks,1,2,4),straight(landmarks,5,6,8),straight(landmarks,9,10,12),straight(landmarks,13,14,16),straight(landmarks,17,18,20)];
 const reach=i=>dist(landmarks[0],landmarks[i+3])/Math.max(.001,dist(landmarks[0],landmarks[i+1]));
 const folded=[9,13,17].filter((i,j)=>fingers[j+2]<.8||reach(i)<1.03).length;
 const grip=folded>=2,thumbOut=dist(landmarks[4],landmarks[5])>size*.35,indexReach=reach(5);
 const curl=fingers[1]<.73||(indexReach<.93&&fingers[1]<.88),extended=fingers[1]>.82&&indexReach>1.06;
 return {landmarks,score,label:score>=.65?label:null,size,fingers,grip,point:grip,open:fingers.slice(1).every(v=>v>.78)&&thumbOut,curl,extended,wrist:landmarks[0],aim:landmarks[5],bend:clamp((.93-fingers[1])/.45,0,1)};
}
export function describePose(p,world){
 if(!p||p.length!==33)return null;
 const visible=indices=>indices.every(i=>Number.isFinite(p[i]?.x)&&Number.isFinite(p[i]?.y)&&(p[i].visibility??0)>=.45&&p[i].y>=-.05&&p[i].y<=1.05);
 if(!visible([11,12]))return null;
 const width=Math.hypot(p[11].x-p[12].x,p[11].y-p[12].y);if(width<.055)return null;
 const shoulder=(p[11].y+p[12].y)/2,hip=(p[23].y+p[24].y)/2,torso=hip-shoulder;
 const hipsTracked=visible([23,24])&&torso>.08,legsTracked=hipsTracked&&visible([25,26]);
 const w=world||p,dx=w[12].x-w[11].x,dz=(w[12].z||0)-(w[11].z||0);
 return {width,torso:hipsTracked?torso:.3,hip:hipsTracked?hip:null,shoulder,yaw:Math.atan2(dz,Math.abs(dx)),knee:legsTracked?(p[25].y-p[26].y)/torso:0,hipsTracked,legsTracked,score:Math.min(p[11].visibility,p[12].visibility),landmarks:p};
}
export class GestureController{
 constructor(){this.reset();}
 reset(){this.baseline=null;this.samples=[];this.lastSeen=-Infinity;this.lastWrist=null;this.lastSupportWrist=null;this.handLabel=null;this.candidate='';this.candidateSince=0;this.equipped='pistol';this.weaponReady=false;this.fireArmed=false;this.wasCurl=false;this.extendedSince=null;this.extendedFrames=0;this.gripLastSeen=-Infinity;this.lastShot=-Infinity;this.lastShield=-Infinity;this.palmSince=null;this.resetSteps();this.smooth={x:0,y:0,turn:0};}
 resetSteps(){this.lastKneeSide=0;this.lastStep=-Infinity;this.stepCount=0;}
 disarm(){this.fireArmed=false;this.wasCurl=false;this.extendedSince=null;this.extendedFrames=0;}
 calibrate(hands,pose,now){
  if(!hands.length){this.samples=[];return {progress:0,ready:false};}
  const hand=hands.find(h=>h.point&&h.extended)||hands[0];
  if(this.samples.length&&dist(hand.aim,this.samples.at(-1).aim)>.09)this.samples=[];
  this.samples.push({pose,aim:hand.aim,time:now});this.samples=this.samples.filter(s=>now-s.time<=5000);
  const elapsed=now-this.samples[0].time,ready=elapsed>=2000&&this.samples.length>=6;
  if(ready){const mean=(list,key)=>list.reduce((s,p)=>s+p[key],0)/list.length,body=this.samples.map(s=>s.pose).filter(Boolean),hips=body.filter(p=>p.hipsTracked!==false&&Number.isFinite(p.hip));this.baseline={aimX:mean(this.samples.map(s=>s.aim),'x'),aimY:mean(this.samples.map(s=>s.aim),'y'),width:body.length?mean(body,'width'):.25,yaw:body.length?mean(body,'yaw'):null,hip:hips.length?mean(hips,'hip'):null,torso:hips.length?mean(hips,'torso'):.3};}
  return {progress:clamp(elapsed/2000,0,1),ready,bodyAvailable:!!pose,legsAvailable:!!pose&&pose.legsTracked!==false};
 }
 update(hands,pose,now){
  const safe={tracked:false,fire:false,shield:false,forward:0,crouch:false,aimX:0,aimY:0,turn:0,weapon:this.equipped,confidence:0,bodyTracked:false,legsTracked:false,armed:false,bend:0,gesture:'SHOW YOUR WEAPON HAND'};
  if(!this.baseline)return safe;
  if(!hands.length){this.disarm();this.palmSince=null;this.resetSteps();return safe;}
  // Cadence is not a lost hand: 400–600 ms inference must still be playable.
  let dominant=(this.handLabel&&hands.find(h=>h.label===this.handLabel))||null;
  if(this.lastWrist){const nearest=hands.reduce((a,b)=>dist(a.wrist,this.lastWrist)<dist(b.wrist,this.lastWrist)?a:b);if(!dominant||dist(dominant.wrist,this.lastWrist)>dist(nearest.wrist,this.lastWrist)+.06)dominant=nearest;}
  dominant||=hands.find(h=>h.point&&h.extended)||hands[0];
  const labelChanged=dominant.label&&this.handLabel&&dominant.label!==this.handLabel;
  // Curling can flip the left/right classifier. Spatial continuity wins; a
  // previously seen supporting fist taking over must still disarm the trigger.
  const supportSwap=this.lastSupportWrist&&this.lastWrist&&(dist(dominant.wrist,this.lastSupportWrist)+.035<dist(dominant.wrist,this.lastWrist)||(labelChanged&&dist(dominant.wrist,this.lastSupportWrist)<.08&&dist(dominant.wrist,this.lastWrist)<.08));
  const handChanged=supportSwap||(this.lastWrist&&dist(dominant.wrist,this.lastWrist)>.35);
  if(handChanged||now-this.lastSeen>1500){this.disarm();this.weaponReady=false;this.candidate='';this.palmSince=null;this.resetSteps();}
  this.lastSeen=now;this.lastWrist=dominant.wrist;if(dominant.label)this.handLabel=dominant.label;
  const support=hands.find(h=>h!==dominant),palm=hands.some(h=>h.open),body=!!pose,hips=body&&pose.hipsTracked!==false&&Number.isFinite(pose.hip),legs=hips&&pose.legsTracked!==false;
  this.lastSupportWrist=support?.wrist||null;
  if(body&&this.baseline.yaw===null)this.baseline.yaw=pose.yaw;
  if(hips&&this.baseline.hip===null){this.baseline.hip=pose.hip;this.baseline.torso=pose.torso;}
  const rifle=dominant.point&&support?.grip&&dist(dominant.wrist,support.wrist)<(pose?.width||this.baseline.width)*2.5;
  const candidate=dominant.point?(rifle?'rifle':'pistol'):'';
  // A missing support hand must not switch weapons mid-trigger.
  if(candidate!==this.candidate){this.candidate=candidate;this.candidateSince=now;}
  const dwell=candidate==='pistol'&&this.equipped==='rifle'?1000:300;
  const held=!!candidate&&now-this.candidateSince>=dwell;
  if(held)this.weaponReady=true;
  if(held&&this.equipped!==candidate){this.equipped=candidate;this.disarm();}
  if(dominant.point)this.gripLastSeen=now;
  const validGrip=dominant.point||now-this.gripLastSeen<650;
  const canArm=dominant.point&&dominant.extended&&!palm;
  if(canArm){if(this.extendedSince===null)this.extendedSince=now;this.extendedFrames++;if(this.extendedFrames>=2&&now-this.extendedSince>=100&&(held||this.weaponReady)){this.fireArmed=true;this.wasCurl=false;}}
  else{this.extendedSince=null;this.extendedFrames=0;}
  // Curl does not require a rigid thumb or unchanged outer-finger silhouette.
  const fire=validGrip&&dominant.curl&&this.fireArmed&&!this.wasCurl&&now-this.lastShot>160&&!palm;
  if(fire){this.lastShot=now;this.wasCurl=true;this.fireArmed=false;}
  if(!validGrip||palm)this.disarm();
  if(palm&&this.palmSince===null)this.palmSince=now;if(!palm)this.palmSince=null;
  const shield=palm&&now-this.palmSince>=650&&now-this.lastShield>=14000;if(shield)this.lastShield=now;
  if(legs){const side=pose.knee>.13?1:pose.knee<-.13?-1:0;if(side&&side!==this.lastKneeSide&&now-this.lastStep>180){this.stepCount=now-this.lastStep<1000?this.stepCount+1:1;this.lastStep=now;this.lastKneeSide=side;}}else this.resetSteps();
  const a=.3,dead=v=>Math.abs(v)<.035?0:v,targetX=clamp(dead(this.baseline.aimX-dominant.aim.x)*2.8,-1,1),targetY=clamp(dead(this.baseline.aimY-dominant.aim.y)*2.8,-.8,.8),yaw=body?pose.yaw-this.baseline.yaw:0;
  this.smooth.x+=(targetX-this.smooth.x)*a;this.smooth.y+=(targetY-this.smooth.y)*a;this.smooth.turn+=(clamp(Math.abs(yaw)>.13?yaw*1.9:0,-1,1)-this.smooth.turn)*a;
  const gesture=palm?'SHIELD / OPEN PALM':fire?'SHOT / RELEASE INDEX':this.wasCurl?'RELEASE INDEX TO REARM':this.fireArmed?'ARMED / CURL INDEX':dominant.point&&dominant.extended?'HOLD POINT TO ARM':'POINT INDEX / FOLD OTHER FINGERS';
  return {...safe,tracked:true,fire,shield,forward:legs&&this.stepCount>=2&&now-this.lastStep<550?1:0,crouch:hips&&pose.hip-this.baseline.hip>this.baseline.torso*.32,aimX:this.smooth.x,aimY:this.smooth.y,turn:body?this.smooth.turn:0,weapon:this.equipped,confidence:dominant.score,bodyTracked:body,legsTracked:legs,armed:this.fireArmed,bend:dominant.bend||0,gesture};
 }
}
