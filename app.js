'use strict';
const $=id=>document.getElementById(id);
let sim=new Fleet(),index=0,playing=true,flat=false,dirty=true,draw,cam,drag,last,carry=0;
let historyRows=[],sending=false,previous=-1;
const bridge=location.protocol==='http:'&&location.search==='?ros';
const nameOf=b=>'R0'+b.id;
const time=t=>new Date(t*50).toISOString().slice(11,19);
const selected=()=>sim.bots[index];
function fit(){cam={x:10,y:7.63,yaw:.158,pitch:.68,zoom:1.13,follow:false};dirty=true}
fit();
function fail(e){$('error').textContent=e.message}
try{draw=renderer($('world'))}catch(e){flat=true;fail(e)}
const tags=sim.bots.map((b,i)=>{
 const el=document.createElement('button');el.onclick=()=>{index=i;dirty=true};el.className='tag';el.textContent=nameOf(b);
 el.style.setProperty('--bot','#'+colors[i].toString(16).padStart(6,'0'));
 $('badges').append(el);
 const btn=document.createElement('button');btn.className='bot';
 btn.innerHTML='<span class="robot"><i></i>'+nameOf(b)+'</span><span></span><span class="bat"><span></span><i><b></b></i></span>';
 btn.querySelector('i').style.background=el.style.getPropertyValue('--bot');
 btn.onclick=()=>{index=i;dirty=true};
 $('roster').append(btn);
 return el;
});
function action(id,fn){
 $(id).onclick=()=>{fn(selected());dirty=true};
}
action('play',()=>playing=!playing);
action('reset',()=>{sim=new Fleet();index=0;playing=true;carry=0;historyRows=[];previous=-1;fit()});
action('stop',()=>{sim.stop=!sim.stop;for(const b of sim.bots)b.v=0;sim.note(sim.stop?'Emergency stop engaged':'Fleet released')});
action('fit',()=>{fit();cam.zoom=.98;flat=!draw});
action('two',()=>flat=true);
action('three',()=>flat=!draw);
action('track',()=>{flat=!draw;cam.follow=!cam.follow;if(cam.follow){cam.zoom=4.6;cam.pitch=.65}else fit()});
action('block',b=>{if(!sim.block(b))sim.note('No free route cell. Try another robot.')});
action('clear',()=>{sim.blocks.clear();for(const b of sim.bots)if(b.next===null)sim.plan(b);sim.note('Obstacles cleared')});
action('link',b=>{b.link=!b.link;if(b.link)b.age=0;sim.note(nameOf(b)+(b.link?' link restored':' link disconnected'))});
action('resume',b=>{if(b.link){b.hold=false;sim.note(nameOf(b)+' hold released')}});
action('export',()=>{
 const csv=['sim_s,robot,state,x_m,y_m,speed_m_s,battery_pct,delivered,heartbeat_age_ms',...historyRows].join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
 a.download='fleet-'+sim.t+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
});
const changeZoom=f=>{cam.zoom=Math.max(.55,Math.min(8,cam.zoom*f));dirty=true};
action('plus',()=>changeZoom(1.25));
action('minus',()=>changeZoom(.8));
action('expand',async()=>{
 try{
   if(document.fullscreenElement)await document.exitFullscreen();
   else await $('stage').requestFullscreen();
 }catch{sim.note('Full screen unavailable')}
});
document.onfullscreenchange=()=>dirty=true;
action('events',()=>{
 const open=$('log').hidden;
 $('log').hidden=!open;$('events').setAttribute('aria-expanded',String(open));
 $('events').textContent=open?'Event log ▾':'Event log ▴';
});
for(const id of ['lidar','paths','reflect','trace'])$(id).onchange=()=>dirty=true;
const world=$('world');
world.onpointerdown=e=>{world.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,cam.yaw,cam.pitch,e.shiftKey,cam.x,cam.y]};
world.onlostpointercapture=()=>drag=null;
world.onpointermove=e=>{
 if(!drag)return;
 if(drag[4]&&!cam.follow){
   const rate=1/Math.min(world.clientWidth/25,world.clientHeight/16)/cam.zoom,dx=(e.clientX-drag[0])*rate,dy=(e.clientY-drag[1])*rate/Math.sin(cam.pitch);
   const c=Math.cos(cam.yaw),s=Math.sin(cam.yaw);
   cam.x=Math.max(0,Math.min(20,drag[5]-dx*c+dy*s));
   cam.y=Math.max(0,Math.min(14,drag[6]-dx*s-dy*c));dirty=true;return;
 }
 cam.yaw=drag[2]+(e.clientX-drag[0])*.007;
 cam.pitch=Math.min(1.54,Math.max(.25,drag[3]+(e.clientY-drag[1])*.007));dirty=true;
};
world.onwheel=e=>{e.preventDefault();changeZoom(Math.exp(-e.deltaY*.001))};
window.onresize=()=>dirty=true;
function mapView(canvas,w,h,opt){
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 const ctx=canvas.getContext('2d'),s=Math.min(w/23,(h-105)/16);
 ctx.setTransform(s,0,0,s,w/2-s*10,h/2-s*7+8);
 ctx.fillStyle='#cdd6db';ctx.fillRect(-w/s,-h/s,3*w/s,3*h/s);
 sim.map.forEach((m,i)=>{
   ctx.fillStyle=m>0?'#263648':m<0?'#ffffff':'#b2c0ca';
   ctx.fillRect(X(i)-.49,Y(i)-.49,.98,.98);
 });
 const b=selected();
 if(opt.lidar&&b.link)b.scan.forEach((d,i)=>{
   const a=b.a+i*2*Math.PI/beams;
   ctx.strokeStyle='#16b39c60';ctx.lineWidth=.024;ctx.beginPath();ctx.moveTo(b.px,b.py);
   ctx.lineTo(b.px+d*Math.cos(a),b.py+d*Math.sin(a));ctx.stroke();
 });
 for(const r of sim.bots){
   ctx.fillStyle=ctx.strokeStyle=tags[r.id-1].style.getPropertyValue('--bot');
   if(opt.paths){
     ctx.beginPath();ctx.moveTo(r.px,r.py);ctx.lineWidth=.09;
     for(const k of [r.next,...r.path])if(k!==null)ctx.lineTo(X(k),Y(k));
     ctx.stroke();
   }
   ctx.beginPath();ctx.arc(r.px,r.py,.38,0,Math.PI*2);ctx.fill();
 }
 return (x,y)=>[.5+s*(x-10)/w,.5+(s*(y-7-.48)+8)/h];
}
function display(){
 const b=selected(),d=Math.min(2,Math.max(1.6,devicePixelRatio));
 const w=Math.round($('stage').clientWidth*d),h=Math.round($('stage').clientHeight*d);
 const opt={paths:$('paths').checked,lidar:$('lidar').checked,reflect:$('reflect').checked,trace:$('trace').checked};
 world.hidden=flat;$('map').hidden=!flat;
 $('three').classList.toggle('chosen',!flat);$('two').classList.toggle('chosen',flat);
 $('zoom').hidden=flat;$('trace').disabled=flat;
 $('scale').textContent=Math.round(cam.zoom*100)+'%';
 $('track').disabled=flat;$('reflect').disabled=flat;
 $('track').textContent=cam.follow?'Overview':'Follow '+nameOf(b);
 $('hint').textContent=flat?'White · free     /     Dark · occupied     /     Gray · unknown':'Drag to orbit   ·   Shift + drag to pan   ·   Scroll to zoom';
 if(!flat&&cam.follow)$('hint').textContent='Follow mode   ·   Foreground racks cut away';
 const project=flat?mapView($('map'),w,h,opt):draw(sim,cam,b,opt,w,h);
 sim.bots.forEach((r,i)=>{
   const [x,y]=flat?project(r.px,r.py):project(r.x,r.y,1.34);
   const tag=tags[i];tag.style.left=x*100+'%';tag.style.top=y*100+'%';
   tag.classList.toggle('selected',i===index);
   tag.hidden=x<0||x>1||y<0||y>1;
   const node=$('roster').children[i];node.classList.toggle('selected',i===index);
   node.children[1].textContent=sim.state(r);
   node.lastChild.firstChild.textContent=Math.round(r.battery)+'%';const bar=node.querySelector('b');
   bar.style.width=r.battery+'%';bar.style.background=r.battery<28?'#ffb362':'#9edfac';
 });
 const alert=sim.bots.some(r=>r.hold||!r.link);
 $('live').textContent=sim.stop?'Stopped':alert?'Link alert':playing?'Running':'Paused';
 $('live').classList.toggle('warn',sim.stop||alert);
 $('stop').textContent=sim.stop?'Release stop':'Emergency stop';$('stop').classList.toggle('active',sim.stop);
 $('play').textContent=playing?'Ⅱ Pause':'▶ Play';$('clock').textContent=time(sim.t);
 $('moving').textContent=sim.bots.filter(r=>r.v>0).length+' / 4';
 $('delivered').textContent=sim.bots.reduce((n,r)=>n+r.done,0);
 $('mapped').textContent=Math.round(sim.map.filter(x=>x!==0).length*100/sim.map.length)+'%';
 $('detail').textContent=nameOf(b)+' · '+sim.state(b);
 const k=sim.goal(b);
 $('telemetry').innerHTML=Object.entries({'Speed':b.v.toFixed(2)+' m/s','Target cell':X(k)+', '+Y(k),'Distance':b.metres.toFixed(1)+' m','Heartbeat age':b.age*50+' ms'}).map(([n,v])=>'<div><small>'+n+'</small><code>'+v+'</code></div>').join('');
 $('message').textContent=sim.stop?'Release the emergency stop to continue.':!b.link?'Heartbeat lost. Restore the link, then release the hold.':b.hold?'Link restored. Release the hold to resume.':'Cut the link to test the 250 ms watchdog. Other robots keep working.';
 $('resume').disabled=!b.hold||!b.link||sim.stop;
 $('link').textContent=b.link?'Cut link':'Restore link';
 $('clear').disabled=!sim.blocks.size;
 const points=historyRows.slice(-240).filter((_,i)=>i%4===index).map(row=>Number(row.split(',')[5]));
 const line=points.map((v,i)=>(i?'L':'M')+(300-5*(points.length-1-i))+','+(45-26*v)).join('');
 $('wave').setAttribute('d',line);$('fill').setAttribute('d',line?line+'L300,45H'+(300-5*(points.length-1))+'Z':'');
 $('latest').textContent=time(sim.log[0][0])+'   /   '+sim.log[0][1];
 $('log').innerHTML=sim.log.map(([t,msg])=>'<div class="event"><time>'+time(t)+'</time>'+msg+'</div>').join('');
}
async function publish(){
 if(!bridge||sending||previous===sim.t||sim.t%4!==0)return;
 sending=true;previous=sim.t;
 try{
   const res=await fetch('/telemetry',{method:'POST',body:JSON.stringify({tick:sim.t,map:[...sim.map],robots:sim.bots.filter(r=>r.link)})});
   $('bridge').textContent=res.ok?'ROS 2 connected':'Bridge error';
 }catch{$('bridge').textContent='Bridge offline'}finally{sending=false}
}
function frame(now){
 if(playing)carry+=Math.min(500,now-(last??now))*Number($('speed').value);
 last=now;
 while(carry>=50){
   sim.tick();carry-=50;dirty=true;publish();
   if(sim.t%10===0){
     for(const r of sim.bots)historyRows.push([sim.t*dt,nameOf(r),sim.state(r),r.x.toFixed(3),r.y.toFixed(3),r.v.toFixed(3),r.battery.toFixed(2),r.done,r.age*50].join(','));
     if(historyRows.length>4800)historyRows.splice(0,4);
   }
 }
 if(dirty){dirty=false;display();publish()}
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
