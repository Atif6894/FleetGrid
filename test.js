'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Fleet,route,key,racks,ray,ik}=require('./fleet.js');
function run(s,n){for(let i=0;i<n;i++)s.tick()}
test('A* takes the shortest detour without wrapping rows',()=>{
 assert.equal(route(0,2,new Set([1])).length,4);
 assert.deepEqual(route(0,2,new Set([1,21])),[]);
 assert.equal(route(20,21,new Set()).length,21);
});
test('LiDAR returns the first rack face, boundary or range limit',()=>{
 assert.equal(ray(1,3,0,racks),1.5);
 assert.equal(ray(0,1,Math.PI,racks),.5);
 assert.equal(ray(0,1,0,racks),8);
});
test('all service poses satisfy both 490 mm link lengths',()=>{
 for(let i=0;i<=32;i++){
   const t=Math.sin(i*Math.PI/32),x=.16+.61*t,z=.32+.12*t;
   const [u,v]=ik(x,z);
   assert.ok(Math.abs(Math.hypot(u,v)-.49)<1e-8);
   assert.ok(Math.abs(Math.hypot(x-u,z-v)-.49)<1e-8);
 }
});
test('an injected obstacle changes the route without blocking the station',()=>{
 const s=new Fleet(),r=s.bots[0],old=r.path.slice();
 assert.ok(s.block(r));assert.notDeepEqual(old,r.path);
 assert.ok(r.path.length&&!r.path.some(k=>s.blocks.has(k)));
 for(let i=0;i<700;i++){s.tick();assert.ok(!s.blocks.has(r.cell))}
 assert.ok(r.done>0);
});
test('hold latches at 250 ms, persists on reconnect and isolates the fault',()=>{
 const s=new Fleet(),r=s.bots[0];run(s,20);r.link=false;run(s,4);
 assert.equal(r.hold,false);s.tick();assert.ok(r.hold);
 const at=r.metres;r.link=true;run(s,100);
 assert.equal(at,r.metres);assert.ok(s.bots[1].metres>at);
 r.hold=false;run(s,25);assert.ok(r.metres>at);
});
test('emergency stop freezes every motion and allows restart',()=>{
 const s=new Fleet();run(s,15);s.stop=true;
 const positions=()=>s.bots.map(b=>[b.x,b.y,b.a,b.service]);
 const before=positions();run(s,30);assert.deepEqual(positions(),before);
 s.stop=false;run(s,30);assert.notDeepEqual(positions(),before);
});
test('200 second fleet benchmark, no overlapping reservations or rack entries',t=>{
 const s=new Fleet(),start=performance.now();
 let charging=false,maxError=0;
 for(let i=0;i<4000;i++){
   s.tick();const cells=new Set();
   for(const b of s.bots){
     for(const k of [b.cell,b.next])if(k!==null){
       assert.ok(!cells.has(k)&&!racks.has(k));cells.add(k);
     }
     assert.ok(b.battery>0&&b.battery<=100);
     charging||=b.job==='Charging';
     maxError=Math.max(maxError,Math.hypot(b.px-b.x,b.py-b.y));
   }
 }
 const total=s.bots.reduce((n,b)=>n+b.done,0);
 t.diagnostic(total+' deliveries, peak position error '+maxError.toFixed(3)+' m, '+Math.round(performance.now()-start)+' ms CPU-side elapsed');
 assert.ok(charging&&total>=20&&maxError<.3);
 assert.ok(s.map[key(3,3)]>0&&s.map[key(7,5)]<0);
});
