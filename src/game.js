import {clamp} from './gestures.js';
export const WEAPONS={pistol:{name:'P-12 / SERVICE PISTOL',capacity:12,damage:44,interval:.26,reload:1.4,speed:110},rifle:{name:'AR-30 / ASSAULT RIFLE',capacity:30,damage:27,interval:.105,reload:2,speed:145}};
export function segmentSphere(a,b,c,r){const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,l=dx*dx+dy*dy+dz*dz,t=clamp(((c.x-a.x)*dx+(c.y-a.y)*dy+(c.z-a.z)*dz)/(l||1),0,1);return Math.hypot(a.x+dx*t-c.x,a.y+dy*t-c.y,a.z+dz*t-c.z)<=r?t:null;}
export class Game{
 constructor(random=Math.random){this.random=random;this.obstacles=[];this.events=[];this.reset();}
 reset(){this.player={x:0,z:8,y:1.7,yaw:0,pitch:0,health:100,crouch:false};this.time=0;this.wave=0;this.score=0;this.kills=0;this.weapon='pistol';this.mag={pistol:12,rifle:30};this.reserve={pistol:72,rifle:180};this.enemies=[];this.bullets=[];this.enemyBullets=[];this.reloadUntil=0;this.shieldUntil=0;this.shieldReady=0;this.lastFire=-10;this.nextWave=2;this.over=false;this.active=true;this.events=[];this.id=0;}
 emit(type,data={}){this.events.push({type,...data});}
 equip(w){if(WEAPONS[w]&&w!==this.weapon){this.weapon=w;this.reloadUntil=0;this.emit('equip');}}
 reload(){const w=this.weapon;if(this.reloadUntil||this.mag[w]>=WEAPONS[w].capacity||this.reserve[w]<=0||this.over)return false;this.reloadUntil=this.time+WEAPONS[w].reload;this.emit('reload');return true;}
 shield(){if(this.time<this.shieldReady||this.over)return false;this.shieldUntil=this.time+3;this.shieldReady=this.time+14;this.emit('shield');return true;}
 fire(direction){const w=WEAPONS[this.weapon];if(!this.active||this.over||this.reloadUntil||this.time-this.lastFire<w.interval)return false;if(this.mag[this.weapon]===0){this.emit('empty');return false;}this.lastFire=this.time;this.mag[this.weapon]--;this.bullets.push({x:this.player.x,y:this.player.y-.03,z:this.player.z,vx:direction.x*w.speed,vy:direction.y*w.speed,vz:direction.z*w.speed,life:1,damage:w.damage});this.emit('shot');return true;}
 blocked(x,z,r=.38){if(Math.hypot(x,z)>33)return true;return this.obstacles.some(o=>o.kind==='circle'?Math.hypot(x-o.x,z-o.z)<o.r+r:Math.abs(x-o.x)<o.w/2+r&&Math.abs(z-o.z)<o.d/2+r);}
 move(actor,dx,dz,r=.38){if(!this.blocked(actor.x+dx,actor.z,r))actor.x+=dx;if(!this.blocked(actor.x,actor.z+dz,r))actor.z+=dz;}
 spawnWave(){this.wave++;const count=Math.min(4+this.wave*2,24);for(let i=0;i<count;i++){const angle=(i/count)*Math.PI*2+(this.random()-.5)*.4;let x=Math.sin(angle)*27,z=Math.cos(angle)*27;for(let a=0;a<30&&this.blocked(x,z,.7);a++){x=(this.random()-.5)*55;z=(this.random()-.5)*55;}this.enemies.push({id:++this.id,x,z,y:1.15,hp:75+this.wave*7,speed:1.1+Math.min(this.wave*.12,1.1),cooldown:1+this.random()*3,phase:this.random()*7});}this.emit('wave',{wave:this.wave});}
 damage(amount){if(this.over)return;if(this.time<this.shieldUntil){this.emit('deflect');return;}this.player.health=Math.max(0,this.player.health-amount);this.emit('hurt');if(this.player.health===0){this.over=true;this.active=false;this.emit('gameover');}}
 // Axis-aligned architecture and circular vegetation intercept both projectile types.
 wallHit(a,b){for(const o of this.obstacles){if(o.kind==='circle'){if(b.y<o.height&&segmentSphere({...a,y:0},{...b,y:0},{x:o.x,y:0,z:o.z},o.r)!==null)return true;}else{let lo=0,hi=1;for(const [key,min,max] of [['x',o.x-o.w/2,o.x+o.w/2],['y',0,o.height],['z',o.z-o.d/2,o.z+o.d/2]]){const d=b[key]-a[key];if(Math.abs(d)<1e-8){if(a[key]<min||a[key]>max){lo=2;break;}}else{const t1=(min-a[key])/d,t2=(max-a[key])/d;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));}}if(lo<=hi)return true;}}return false;}
 update(dt,input={}){
  if(!this.active||this.over)return;dt=Math.min(dt,.05);this.time+=dt;
  const p=this.player;p.crouch=!!input.crouch;p.y+=( (p.crouch?1.05:1.7)-p.y)*Math.min(1,dt*12);
  p.yaw+=(input.turn||0)*dt*1.4;p.pitch=clamp(p.pitch+(input.lookY||0),-1.1,1.1);p.yaw+=input.lookX||0;
  const forward=input.forward||0,strafe=input.strafe||0,speed=(p.crouch?1.8:3.8)*dt/Math.max(1,Math.hypot(forward,strafe));
  this.move(p,(-Math.sin(p.yaw)*forward+Math.cos(p.yaw)*strafe)*speed,(-Math.cos(p.yaw)*forward-Math.sin(p.yaw)*strafe)*speed);
  if(this.reloadUntil&&this.time>=this.reloadUntil){const w=this.weapon,amount=Math.min(WEAPONS[w].capacity-this.mag[w],this.reserve[w]);this.mag[w]+=amount;this.reserve[w]-=amount;this.reloadUntil=0;this.emit('loaded');}
  if(!this.enemies.length&&this.nextWave&&this.time>=this.nextWave){this.nextWave=0;this.spawnWave();}
  for(const e of this.enemies){
   e.cooldown-=dt;const dx=p.x-e.x,dz=p.z-e.z,d=Math.hypot(dx,dz);
   if(d>5){const amount=e.speed*dt;this.move(e,dx/d*amount,dz/d*amount,.55);}
   if(d<26&&e.cooldown<=0){e.cooldown=Math.max(1.1,3.4-this.wave*.12)+this.random();const y=p.y,dy=y-e.y,len=Math.hypot(dx,dz,dy),spread=p.crouch?.10:.045;this.enemyBullets.push({x:e.x,y:e.y,z:e.z,vx:(dx/len+(this.random()-.5)*spread)*13,vy:dy/len*13,vz:(dz/len+(this.random()-.5)*spread)*13,life:3});this.emit('enemy-shot',{x:e.x,z:e.z});}
  }
  for(const b of this.bullets){const a={x:b.x,y:b.y,z:b.z};b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.life-=dt;
   if(this.wallHit(a,b)){b.life=0;this.emit('impact',{x:b.x,y:b.y,z:b.z});continue;}
   let hit=null,t=Infinity;for(const e of this.enemies){if(e.hp<=0)continue;const h=segmentSphere(a,b,{x:e.x,y:e.y,z:e.z},.7);if(h!==null&&h<t){t=h;hit=e;}}
   if(hit){hit.hp-=b.damage;b.life=0;this.score+=10;this.emit('hit',{x:hit.x,y:hit.y,z:hit.z});if(hit.hp<=0){this.kills++;this.score+=100;this.emit('kill',{id:hit.id,x:hit.x,y:hit.y,z:hit.z});}}
   if(b.y<0){b.life=0;this.emit('impact',{x:b.x,y:0,z:b.z});}
  }
  for(const b of this.enemyBullets){const a={x:b.x,y:b.y,z:b.z};b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.life-=dt;if(this.wallHit(a,b)){b.life=0;continue;}if(segmentSphere(a,b,{x:p.x,y:p.y-.35,z:p.z},p.crouch?.38:.48)!==null){b.life=0;this.damage(10+Math.min(this.wave,10));}}
  this.bullets=this.bullets.filter(b=>b.life>0);this.enemyBullets=this.enemyBullets.filter(b=>b.life>0);const count=this.enemies.length;this.enemies=this.enemies.filter(e=>e.hp>0);
  if(count&&!this.enemies.length){this.nextWave=this.time+7;p.health=Math.min(100,p.health+22);this.reserve.pistol=Math.min(144,this.reserve.pistol+36);this.reserve.rifle=Math.min(360,this.reserve.rifle+90);this.score+=this.wave*200;this.emit('clear');}
 }
}
