'use strict';
const colors=[0x2685fd,0xff681a,0x00bc93,0x9d67ff];
const ink=0x263441,steel=0x586c80,cream=0xe9eeef,gold=0xffad26;
function warehouse(box,sim,selected,opt,motion){
 function line(x,y,u,v,z,width,color,kind=0){
   box((x+u)/2,(y+v)/2,z,Math.hypot(u-x,v-y),width,.012,color,kind,Math.atan2(v-y,u-x));
 }
 function parcel(x,y,z,w,d,h,col){
   box(x,y,z+h/2,w,d,h,col);
   box(x,y,z+h+.004,.078,d*.98,.008,0xf5d7a0);
   box(x+w*.21,y+d/2,z+h*.56,w*.25,.011,h*.32,cream,6);
   box(x+w*.23,y-.12,z+h+.008,.21,.155,.01,cream,6);
   box(x,y+d/2,z+h*.86,.078,.012,h*.28,0xf5d7a0);
   box(x,y,z-.027,w+.055,d+.045,.054,0x8f6945);
 }
 // Loading apron, segmented doors, dock lights and bumper guards.
 for(const y of [-.73,14.73])box(10,y,-.04,21.8,.18,.21,ink,1);
 for(const x of [-.75,20.75])box(x,7,-.04,.20,15.6,.21,ink,1);
 for(let x=0;x<=20;x++){
   box(x,14.74,.073,.64,.092,.016,x%2?ink:gold);
   if(x%4===0)box(x,14.76,.09,.12,.08,.03,cream,2);
 }
 for(const x of [1.5,5.75,10,14.25,18.5]){
   box(x,-.87,1.22,4.23,.18,2.52,0x475e70,1);
   box(x,-.74,1.11,3.48,.13,2.21,0x182739);
   for(let i=0;i<12;i++)box(x,-.646,.135+i*.16,3.07,.05,.149,0x82919b,1);
   for(const j of [-1,1]){
     box(x+1.63*j,-.60,1,.115,.14,2,ink);
     box(x+1.63*j,-.523,.42,.118,.015,.71,gold);
     box(x+1.36*j,-.606,.48,.16,.079,.84,ink);
     box(x+1.90*j,-.728,1.57,.14,.08,.38,0x2ef4bc,2);
   }
   box(x,-.68,2.29,3.74,.24,.16,ink,1);
   box(x,-.53,2.24,2.93,.06,.066,0xe1faff,3);
 }
 // Painted lane chevrons and perimeter safety stripes.
 for(const x of [2.25,5.5,8.75,11.25,14.5,17.75]){
   for(const y of [5.78,12.1])for(const sign of [-1,1])
     line(x-.13,y+sign*.15,x+.05,y,.025,.052,0xdee5e8);
 }
 for(const x of [-.34,20.34])for(let i=0;i<29;i++){
   box(x,i*.5,.023,.225,.095,.013,i%2?gold:ink,0,.62);
 }
 for(const y of [-.55,14.55])line(-.54,y,20.54,y,.013,.085,ink);
 for(const x of [-.55,20.55])line(x,-.55,x,14.55,.013,.085,ink);
 for(const y of [2.23,4.78,8.22,10.77])for(const x of [3,9,14])
   line(x-.62,y,x+(x===9?2:3)+.62,y,.017,.048,0xf7b837);
 for(const y of [.22,7,13.78])for(let x=1;x<20;x+=.85)
   box(x,y,.024,.4,.046,.009,cream);
 for(const x of [1.8,18.2])for(let y=2;y<13;y+=.75)box(x,y,.018,.04,.34,.009,cream);
 for(const rack of banks){
   const {x,y,n}=rack;
   if(opt.cut.has(rack)){
     box(x+(n-1)/2,y+.5,.04,n,1.88,.08,steel);
     for(const dy of [-.41,1.41])box(x+(n-1)/2,y+dy,.09,n,.075,.04,gold);
     continue;
   }
   for(const o of [-.45,1.45]){
     for(let i=0;i<=n;i+=n===3?1:2){
       box(x+i-.45,y+o,1,.115,.108,2,0x184366);
       box(x+i-.45,y+o,2.012,.13,.13,.046,0x7998ae,1);
       box(x+i-.45,y+o,.44,.159,.16,.064,ink);
       box(x+i-.45,y+o,.18,.153,.156,.36,gold);
       box(x+i-.45,y+o,1.72,.115,.107,.18,cream);
     }
     for(const z of [.16,.98,1.80])box(x+(n-1)/2,y+o,z,n,.093,.10,0xe97016);
   }
   for(let i=0;i<n;i++){
     box(x+i,y+1.51,1.8,.33,.026,.088,cream,6);
     box(x+i,y-.51,1.8,.33,.026,.088,cream,6);
   }
   for(let l=0;l<2;l++){
     box(x+(n-1)/2,y+.5,.185+.82*l,n-.04,1.84,.065,steel,1);
     for(let j=0;j<2;j++)for(let i=0;i<n;i++){
       const seed=(x*5+y*3+i*13+j*23+l*17)%37;
       if(seed%9===2)continue;
       parcel(x+i,y+j*.9+.05,.276+.82*l,.79,.74,.43+seed%4*.06,[0xc89157,0xb87949,0xd4a467,0xd7ae74,0x588aa7][seed%5]);
     }
   }
   for(const side of [-.45,n-.55])for(const tilt of [-.70,.70])
     box(x+side,y+.5,1,2.37,.045,.046,steel,1,Math.PI/2,tilt);
 }
 for(const p of sim.blocks){
   box(X(p),Y(p),.32,.87,.87,.64,0xef430d);
   for(const t of [-.25,0,.25])box(X(p)+t,Y(p),.65,.115,.69,.018,cream,0,.28);
 }
 // Paint stations and place charging terminals on the outer edge.
 for(const b of sim.bots){
   const col=colors[b.id-1];
   for(const k of [b.pickup,b.drop,b.dock]){
     const x=X(k),y=Y(k),c=k===b.dock?0x178370:col;
     box(x,y,.022,1.28,1.28,.022,c);
     box(x,y,.039,1.15,1.15,.01,0x364551);
     for(let i=-1;i<=1;i++)box(x+.23*i,y,.052,.092,.62,.01,c,0,.4);
     if(k===b.dock){
       box(x+(x?1:-1)*.54,y,.42,.18,.98,.84,ink);
       box(x+(x?1:-1)*.54,y,.86,.16,.84,.06,0x42fac0,2);
     }
   }
   if(opt.paths){
     let x=b.x,y=b.y;
     for(const k of [b.next,...b.path])if(k!==null){
       line(x,y,X(k),Y(k),.069+b.id*.003,.072,col,3);
       x=X(k);y=Y(k);
     }
   }
 }
 if(opt.lidar&&selected.link){
   selected.scan.forEach((d,i)=>{
     const a=selected.a+i*2*Math.PI/beams;
     const x=selected.x+d*Math.cos(a),y=selected.y+d*Math.sin(a);
     if(i%3===0)line(selected.x,selected.y,x,y,.36,.011,0x28adac,2);
     if(d<range)box(x,y,.38,.052,.052,.067,0x04bea7,3);
   });
 }
 for(const b of sim.bots){
   const col=colors[b.id-1],a=b.a,c=Math.cos(a),s=Math.sin(a);
   const status=sim.stop||b.hold?0xff2911:b.job==='Charging'?gold:0x0bf2a1;
   const local=(x,y,z,w,d,h,color,m=0,pitch=0,cyl=0)=>
     box(b.x+c*x-s*y,b.y+s*x+c*y,z,w,d,h,color,m,a,pitch,cyl);
   motion(b.v*c*.025,b.v*s*.025);
   // Split bumper, laser window, recessed wheel hubs and control panel.
   local(0,0,.165,.91,.765,.19,ink);
   local(0,0,.238,.921,.774,.025,col,2);
   local(.438,0,.32,.025,.38,.093,ink);
   local(.455,0,.32,.017,.16,.035,0x8beaff,2);
   local(.055,0,.50,.19,.31,.04,ink);
   local(.055,0,.525,.14,.20,.012,0x59adcd,2);
   for(const j of [-1,1]){
     for(const i of [-1,1]){
       const u=.269*i,v=.375*j;
       for(const [offset,diameter,mat] of [[0,.274,0x151d26],[.038,.188,steel],[.049,.117,cream],[.057,.07,ink]]){
         box(b.x+c*u-s*(v+j*offset),b.y+s*u+c*(v+j*offset),.146,diameter,diameter,offset?.022:.078,mat,0,a+Math.PI/2,Math.PI/2,1);
       }
       local(.33*i,.263*j,.49,.042,.042,.025,cream,1,0,1);
     }
     for(let i=0;i<5;i++)local(-.17+i*.05,.36*j,.35,.022,.025,.07,ink);
     local(-.43,j*.22,.34,.025,.12,.04,0xff4317,2);
   }
   local(0,0,.324,.85,.71,.21,cream);
   local(0,0,.44,.79,.66,.084,col);
   for(const j of [-1,1]){
     local(0,j*.365,.15,.31,.056,.23,ink);
     local(0,j*.362,.34,.54,.012,.06,col);
     local(.43,j*.21,.345,.022,.14,.062,status,2);
     local(-.22,j*.28,.49,.25,.05,.046,steel,1);
   }
   local(.285,0,.51,.215,.215,.10,ink,1,0,1);
   local(.285,0,.58,.19,.19,.046,status,2,0,1);
   local(.285,0,.62,.19,.19,.04,ink,1,0,1);
   const reach=Math.sin(Math.PI*b.service/32);
   const x=.16+.61*reach,z=.32+.12*reach;
   const [ex,ez]=ik(x,z);
   function link(ax,az,bx,bz){
     local(-.32+(ax+bx)/2,0,.49+(az+bz)/2,Math.hypot(ax-bx,az-bz),.093,.089,cream,0,Math.atan2(bz-az,bx-ax));
     for(const [diam,len,mat] of [[.16,.146,ink],[.105,.158,col],[.065,.169,cream]]){
       box(b.x+c*(ax-.32),b.y+s*(ax-.32),.49+az,diam,diam,len,mat,0,a+Math.PI/2,Math.PI/2,1);
     }
   }
   link(0,0,ex,ez);link(ex,ez,x,z);
   local(x-.32,0,.46+z,.29,.4,.056,col);
   for(const side of [-1,1])local(x-.32,.195*side,.37+z,.24,.027,.18,ink);
   if(b.cargo){
     local(x-.32,0,.295+z,.38,.33,.26,0xe3ac66);
     local(x-.32,0,.428+z,.08,.33,.016,cream);
   }
   motion(0,0);
   if(b.job==='Charging'||b.service||b.hold){
     for(let i=0;i<15;i++){
       const t=((sim.t+i*7)%25)*dt;
       const r=.23+t*.34;
       box(b.x+Math.cos(i*8)*r,b.y+Math.sin(i*8)*r,.34+1.5*t-1.08*t*t,.04,.04,.043,status,3);
     }
   }
 }
}
