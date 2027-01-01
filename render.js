'use strict';
function renderer(canvas){
 const gl=canvas.getContext('webgl2',{alpha:false,preserveDrawingBuffer:true});
 if(!gl)throw Error('Enable WebGL 2 to view the warehouse');
 function program(v,f){
   const p=gl.createProgram();
   for(const [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
     const s=gl.createShader(type);
     gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+src);
     gl.compileShader(s);
     if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
     gl.attachShader(p,s);
   }
   gl.linkProgram(p);
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
   return p;
 }
 const scene=program(`
 layout(location=0) in vec3 point;
 layout(location=1) in vec3 normal;
 layout(location=2) in vec3 base;
 layout(location=3) in vec3 size;
 layout(location=4) in vec3 paint;
 layout(location=5) in vec3 params;
 layout(location=6) in vec2 speed;
 uniform vec3 right,up,eye,focus;
 uniform vec2 scale;
 uniform float mirror;
 out vec3 n,p,c;
 out vec2 velocity;
 out float kind;
 void main(){
   float a=params.x,b=params.y;
   vec3 d=vec3(cos(a),sin(a),0),e=vec3(-d.y,d.x,0),z=vec3(0,0,1);
   mat3 R=mat3(d*cos(b)+z*sin(b),e,z*cos(b)-d*sin(b));
   n=normalize(R*normal);p=base+R*(point*size);
   c=paint;kind=params.z;
   vec3 q=vec3(p.xy,p.z*mirror)-focus;
   vec3 motion=vec3(speed,0);
   velocity=vec2(dot(motion,right),dot(motion,up))*scale*.5;
   gl_Position=vec4(vec2(dot(q,right),dot(q,up))*scale,-dot(q,eye)*.027,1);
 }`,`
 in vec3 n,p,c;
 in vec2 velocity;
 in float kind;
 uniform float mirror;
 uniform vec3 eye;
 layout(location=0) out vec4 rgb;
 layout(location=1) out vec4 vel;
 void main(){
   vec3 N=normalize(n),L=normalize(vec3(-.45,-.6,1.)),H=normalize(eye+L);
   vec3 albedo=pow(c,vec3(2.2));
   float metal=kind==1.? .72:0.,rough=metal>.1?.39:.68;
   float nl=max(dot(N,L),0.),nv=max(dot(N,eye),.01),nh=max(dot(N,H),0.);
   float a2=pow(rough,4.),k=pow(rough+1.,2.)*.125;
   float D=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.));
   float G=.25/((nl*(1.-k)+k)*(nv*(1.-k)+k));
   vec3 F=mix(vec3(.04),albedo,metal);
   F+=(1.-F)*pow(1.-max(dot(eye,H),0.),5.);
   vec3 col=albedo*(.34+.14*N.z)+nl*(albedo*(1.-metal)*.68+F*D*G*1.6);
   // Thin polymer diffuser: wrapped backlight and forward scattering.
   if(kind==2.)col+=albedo*(.62+.45*max(dot(-N,L),0.)+.32*pow(1.-min(nv,1.),3.));
   if(kind==3.)col=albedo*1.8;
   if(kind==4.)col*=.84+.16*smoothstep(0.,.026,min(abs(fract(p.x)-.5),abs(fract(p.y)-.5)));
   // Integrate haze in the overhead strip lights.
   float haze=0.;
   for(int i=0;i<6;i++){
     vec3 q=p+eye*(float(i)*.62);
     float s=fract((q.x+.27*q.z)/6.)-.5;
     haze+=exp(-s*s*44.)*.004;
   }
   col+=haze*vec3(.84,.91,1.);
   float opacity=kind==4.?.90:kind==5.?.26:1.;
   rgb=vec4(col,opacity);
   vel=vec4(.5+velocity*22.,0.,opacity);
 }`);
 const post=program(`
 out vec2 uv;
 void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0,1);}
 `,`
 in vec2 uv;
 uniform sampler2D light,flow;
 out vec4 frag;
 void main(){
   vec2 v=(texture(flow,uv).rg-128./255.)/22.;
   vec3 x=texture(light,uv).rgb;
   if(length(v)>.00035){
     for(int i=1;i<=5;i++)x+=texture(light,uv-v*float(i)*.2).rgb;
     x/=6.;
   }
   x=clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);
   frag=vec4(pow(x,vec3(1./2.2)),1.);
 }`);
 // Flat-shaded rings with bevels, generated once per primitive.
 function mesh(sides){
   const data=[],ring=[];
   if(!sides)ring.push([-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]);
   else for(let i=0;i<sides;i++)ring.push([.5*Math.cos(2*Math.PI*i/sides),.5*Math.sin(2*Math.PI*i/sides)]);
   function tri(a,b,c){
     const [x,y,z]=b.map((v,i)=>v-a[i]),[u,v,w]=c.map((t,i)=>t-a[i]);
     const n=[y*w-z*v,z*u-x*w,x*v-y*u];
     for(const p of [a,b,c])data.push(...p,...n);
   }
   for(let i=0;i<ring.length;i++){
     const a=ring[i],b=ring[(i+1)%ring.length];
     const pt=(q,z,r=1)=>[q[0]*r,q[1]*r,z];
     const layers=[[-.5,.95],[-.47,1],[.47,1],[.5,.95]];
     for(let j=1;j<4;j++){
       const l=layers[j-1],h=layers[j];
       tri(pt(a,...l),pt(b,...l),pt(b,...h));tri(pt(a,...l),pt(b,...h),pt(a,...h));
     }
     tri([0,0,.5],pt(a,.5,.95),pt(b,.5,.95));
     tri([0,0,-.5],pt(b,-.5,.95),pt(a,-.5,.95));
   }
   const vao=gl.createVertexArray();gl.bindVertexArray(vao);
   function attribute(id,n,stride,off,div){
     gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,n,gl.FLOAT,false,4*stride,4*off);
     gl.vertexAttribDivisor(id,div);
   }
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
   attribute(0,3,6,0,0);attribute(1,3,6,3,0);
   const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
   for(let i=0;i<5;i++)attribute(i+2,i===4?2:3,14,3*i,1);
   return {vao,buf,count:data.length/6,items:[]};
 }
 const meshes=[mesh(0),mesh(20)],fb=gl.createFramebuffer(),depth=gl.createRenderbuffer();
 const targets=[gl.createTexture(),gl.createTexture()];
 let width=0,height=0;
 function resize(w,h){
   width=canvas.width=w;height=canvas.height=h;
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
   targets.forEach((t,i)=>{
     gl.bindTexture(gl.TEXTURE_2D,t);
     for(const param of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,param,gl.LINEAR);
     for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
     gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t,0);
   });
   gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
   gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
   gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete render target');
 }
 let vx=0,vy=0;
 function shape(x,y,z,w,d,h,color,mat=0,a=0,b=0,cylinder=0){
   meshes[cylinder].items.push(x,y,z,w,d,h,(color>>16)/255,((color>>8)&255)/255,(color&255)/255,a,b,mat,vx,vy);
 }
 function batch(sign){
   gl.uniform1f(gl.getUniformLocation(scene,'mirror'),sign);
   for(const m of meshes)if(m.items.length){
     gl.bindVertexArray(m.vao);gl.bindBuffer(gl.ARRAY_BUFFER,m.buf);
     gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.items),gl.DYNAMIC_DRAW);
     gl.drawArraysInstanced(gl.TRIANGLES,0,m.count,m.items.length/14);
   }
 }
 const clear=()=>meshes.forEach(m=>m.items.length=0);
 return function draw(sim,cam,selected,options,w,h){
   if(w!==width||h!==height)resize(w,h);
   gl.viewport(0,0,w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
   gl.enable(gl.DEPTH_TEST);gl.useProgram(scene);
   gl.clearBufferfv(gl.COLOR,0,[.48,.53,.58,1]);gl.clearBufferfv(gl.COLOR,1,[.5,.5,0,1]);
   gl.clear(gl.DEPTH_BUFFER_BIT);
   const a=cam.yaw,s=Math.sin(a),c=Math.cos(a),u=Math.sin(cam.pitch),v=Math.cos(cam.pitch);
   const f=Math.min(w/(22*Math.abs(c)+16*Math.abs(s)+1),h/((16*Math.abs(c)+22*Math.abs(s))*u+3))*cam.zoom;
   const focus=cam.follow?[selected.x,selected.y,.5]:[10,7,.35];
   for(const [name,vec] of Object.entries({right:[c,s,0],up:[s*u,-c*u,v],eye:[-s*v,c*v,u],focus}))
     gl.uniform3fv(gl.getUniformLocation(scene,name),vec);
   gl.uniform2f(gl.getUniformLocation(scene,'scale'),2*f/w,2*f/h);
   clear();
   warehouse(shape,sim,selected,options,(x,y)=>{vx=x;vy=y});
   const objects=meshes.map(m=>m.items.splice(0));
   if(options.reflect){
     meshes.forEach((m,i)=>m.items=objects[i]);batch(-1);
     gl.clear(gl.DEPTH_BUFFER_BIT);
   }
   meshes.forEach(m=>m.items=[]);
   shape(10,7,-.14,21.5,15.5,.28,0xb7c1c5,4);
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
   batch(1);clear();
   for(const r of banks)shape(r.x+r.n/2-.38,r.y+.59,.006,r.n+.25,2.26,.008,0x26333f,5);
   for(const b of sim.bots)shape(b.x+.04,b.y+.06,.009,1.08,.98,.008,0x101620,5,0,0,1);
   batch(1);gl.disable(gl.BLEND);
   meshes.forEach((m,i)=>m.items=objects[i]);batch(1);
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);gl.useProgram(post);
   targets.forEach((t,i)=>{
     gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);
     gl.uniform1i(gl.getUniformLocation(post,i?'flow':'light'),i);
   });
   gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);
   return (x,y,z)=>[(w/2+f*((x-focus[0])*c+(y-focus[1])*s))/w,
     (h/2-f*((x-focus[0])*s*u-(y-focus[1])*c*u+(z-focus[2])*v))/h];
 };
}
