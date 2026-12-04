import {clamp} from './gestures.js';
export class TrackingHealth{
 constructor(){this.reset(0);}
 reset(now){this.lastResult=-Infinity;this.lastHand=now;this.period=140;this.state={tracked:false};}
 observe(state,now){const interval=now-this.lastResult;if(interval>0&&interval<1500)this.period=this.period*.65+interval*.35;this.lastResult=now;this.state=state;if(state.tracked)this.lastHand=now;}
 read(now,enabled=true){
  const timeout=clamp(this.period*2.4,450,1100),fresh=enabled&&now-this.lastResult<=timeout&&now-(this.state.sourceAt??this.lastResult)<=1500,usable=fresh&&this.state.tracked;
  const neutral={...this.state,tracked:false,fire:false,shield:false,forward:0,turn:0,aimX:0,aimY:0,crouch:false,armed:false};
  const bodyFresh=now-(this.state.bodyAt??this.lastResult)<=750;
  const input=usable?(bodyFresh?this.state:{...this.state,forward:0,turn:0,crouch:false,bodyTracked:false,legsTracked:false}):neutral;
  return {input,locked:!usable,warning:!enabled||(!usable&&now-this.lastHand>Math.max(900,timeout)),timeout,age:now-this.lastResult};
 }
}
