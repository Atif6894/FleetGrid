'use strict';
// Metres, radians, seconds. One grid cell is one metre.
const W=21,H=15,dt=.05,beams=120,range=8;
const key=(x,y)=>x+W*y, X=k=>k%W, Y=k=>Math.floor(k/W);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const racks=new Set(),banks=[];
for(const y of [3,9])for(const [x,n] of [[3,4],[9,3],[14,4]]){
 banks.push({x,y,n});
 for(let j=0;j<2;j++)for(let i=0;i<n;i++)racks.add(key(x+i,y+j));
}
function route(start,end,blocked){
 const distance=k=>Math.abs(X(k)-X(end))+Math.abs(Y(k)-Y(end));
 const open=[start],cost={[start]:0},prev={};
 while(open.length){
   let best=0;
   for(let i=1;i<open.length;i++)if(cost[open[i]]+distance(open[i])<=cost[open[best]]+distance(open[best]))best=i;
   const k=open.splice(best,1)[0];
   if(k===end){
     const path=[];
     for(let p=k;p!==start;p=prev[p])path.unshift(p);
     return path;
   }
   for(const p of [k+1,k-1,k+W,k-W]){
     if(p<0||p>=W*H||Math.abs(X(p)-X(k))>1||racks.has(p)||blocked.has(p))continue;
     if(cost[p]===undefined||cost[p]>cost[k]+1){
       cost[p]=cost[k]+1;prev[p]=k;
       if(!open.includes(p))open.push(p);
     }
   }
 }
 return [];
}
// Traverse cell boundaries, returning the first hit.
function ray(x,y,a,walls){
 const u=Math.cos(a),v=Math.sin(a),sx=Math.sign(u),sy=Math.sign(v);
 let i=Math.round(x),j=Math.round(y),d=0;
 let dx=u?(i+sx*.5-x)/u:Infinity,dy=v?(j+sy*.5-y)/v:Infinity;
 while(d<range){
   if(i<0||i>=W||j<0||j>=H||walls.has(key(i,j)))return d;

   if(dx<dy){i+=sx;d=dx;dx+=1/Math.abs(u)}
   else{j+=sy;d=dy;dy+=1/Math.abs(v)}
 }
 return range;
}
// Grid SLAM with known starting poses and heading. Match scan endpoints
// against accumulated evidence before integrating the current scan.
function observe(sim,r){
 const walls=new Set([...racks,...sim.blocks]);
 for(const b of sim.bots)if(b!==r)walls.add(key(Math.round(b.x),Math.round(b.y)));

 r.scan=Array.from({length:beams},(_,i)=>ray(r.x,r.y,r.a+i*2*Math.PI/beams,walls));
 const hits=[];
 r.scan.forEach((d,i)=>{
   if(d>=range)return;
   const a=r.a+i*2*Math.PI/beams;
   hits.push([(d+.025)*Math.cos(a),(d+.025)*Math.sin(a)]);
 });
 const score=(x,y)=>hits.reduce((sum,[u,v])=>{
   const i=Math.round(x+u),j=Math.round(y+v);
   return sum+(i>=0&&i<W&&j>=0&&j<H?sim.map[key(i,j)]:0);
 },0);
 let best=score(r.px,r.py),bx=r.px,by=r.py;
 for(const [dx,dy] of [[.025,0],[-.025,0],[0,.025],[0,-.025]]){
   const s=score(r.px+dx,r.py+dy);
   if(s>best+5){best=s;bx=r.px+dx;by=r.py+dy}
 }
 r.px=bx;r.py=by;
 for(let i=0;i<beams;i++){
   const a=r.a+i*2*Math.PI/beams,d=r.scan[i];
   for(let t=0;t<d-.06;t+=.22){
     const x=Math.round(bx+t*Math.cos(a)),y=Math.round(by+t*Math.sin(a));
     if(x>=0&&x<W&&y>=0&&y<H){
       const p=key(x,y);sim.map[p]=Math.max(-8,sim.map[p]-1);
     }
   }
 }
 for(const [dx,dy] of hits){
   const x=Math.round(bx+dx),y=Math.round(by+dy);
   if(x>=0&&x<W&&y>=0&&y<H){
     const k=key(x,y);sim.map[k]=Math.min(8,sim.map[k]+4);
   }
 }
}
function ik(x,z){
 const l=.49,a=Math.acos(Math.max(-1,Math.min(1,(x*x+z*z)/(2*l*l)-1)));
 const b=Math.atan2(z,x)+a/2;
 return [l*Math.cos(b),l*Math.sin(b)];
}
class Fleet {
 constructor(){
   this.t=0;this.stop=false;this.blocks=new Set();this.map=new Int8Array(W*H);
   this.log=[];this.samples=[];this.bots=[];
   for(let i=0;i<4;i++){
     const right=i%2,top=i<2,x=right?19:1,y=top?1:13;
     const [u,v]=[[7,5],[16,6],[5,8],[13,11]][i];
     this.bots.push({id:i+1,x:u,y:v,px:u,py:v,a:right?Math.PI:0,cell:key(u,v),
       next:null,path:[],pickup:key(x,y),drop:key(right?12:8,top?6:8),dock:key(right?20:0,top?5:9),
       job:i%2?'Deliver':'Collect',cargo:!!right,battery:[88,72,56,29][i],v:0,age:0,link:true,
       hold:false,done:0,wait:0,service:0,metres:0});
   }
   for(const b of this.bots){this.plan(b);observe(this,b)}
   this.note('Four robots dispatched');
 }
 note(msg){this.log.unshift([this.t,msg]);this.log.length=Math.min(40,this.log.length)}
 goal(b){return b.job==='Collect'?b.pickup:b.job==='Deliver'?b.drop:b.dock}
 occupied(b){
   const s=new Set(this.blocks);
   for(const r of this.bots)if(r!==b){s.add(r.cell);if(r.next!==null)s.add(r.next)}
   return s;
 }
 plan(b){b.path=route(b.cell,this.goal(b),this.occupied(b))}
 block(b){
   const used=this.occupied(b);
   const stations=this.bots.flatMap(r=>[r.pickup,r.drop,r.dock]);
   const p=b.path.find(k=>k!==b.next&&!used.has(k)&&!stations.includes(k));
   if(p===undefined)return false;
   this.blocks.add(p);
   this.note('Aisle blocked at '+X(p)+', '+Y(p));
   for(const r of this.bots)r.path=route(r.next??r.cell,this.goal(r),this.occupied(r));
   return true;
 }
 state(b){return this.stop?'E-stop':b.age>=5?'Offline':b.hold?'Hold':b.service?'Handling':b.wait?'Waiting':b.job}
 tick(){
   this.t++;
   for(const b of this.bots){
     b.age=b.link?0:b.age+1;
     if(b.age===5){b.hold=true;this.note('R0'+b.id+' heartbeat timeout')}
     if(this.stop||b.hold){b.v=0;continue}
     if(b.job==='Charging'){
       b.battery=Math.min(100,b.battery+dt*7);
       if(b.battery>=99){b.job='Collect';this.plan(b)}
       continue;
     }
     if(b.cell===this.goal(b)){
       if(b.job==='Dock'){b.job='Charging';continue}
       if(++b.service===16)b.cargo=b.job==='Collect';
       if(b.service===32){
         b.service=0;
         if(b.job==='Deliver'){b.done++;this.note('R0'+b.id+' delivered tote '+b.done);b.job=b.battery<28?'Dock':'Collect'}
         else b.job='Deliver';
         this.plan(b);
       }
       continue;
     }
     if(b.next===null){
       this.plan(b);
       if(!b.path.length){b.wait++;continue}
       b.wait=0;b.next=b.path.shift();
     }
     const dx=X(b.next)-b.x,dy=Y(b.next)-b.y,d=Math.hypot(dx,dy);
     const turn=wrap(Math.atan2(dy,dx)-b.a);
     b.a+=Math.max(-.18,Math.min(.18,turn));
     if(Math.abs(turn)>.18)continue;
     b.v=Math.min(1.6,b.v+dt*3,Math.sqrt(6*d));
     const step=Math.min(d,b.v*dt);
     b.x+=step*dx/d;b.y+=step*dy/d;
     b.px+=step*dx/d*1.003;b.py+=step*dy/d*1.003;
     b.metres+=step;b.battery=Math.max(0,b.battery-.53*step);
     if(step===d){b.cell=b.next;b.next=null;b.v=0}
   }
   if(this.t%4===0)for(const b of this.bots)if(b.link)observe(this,b);
 }
}
if(typeof module!=='undefined')module.exports={Fleet,route,racks,key,ik,ray,observe};
