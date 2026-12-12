'use strict';
const map=new Image(),sprites=new Image(),army=new Image(),champions=new Image();
const ready=Promise.all([map,sprites,army,champions].map((im,i)=>{
 im.src=['basin','towers','army','champions'][i]+'.webp';
 return im.decode();
}));
let w,h,zoom,camX,camY,mini,magnify=1;
function resize(){
 w=innerWidth;h=innerHeight;
 const d=Math.min(devicePixelRatio,2);
 canvas.width=w*d;canvas.height=h*d;
 zoom=Math.max(w/size,h/size,Math.min(Math.max(w/680,h/485,1.1)*magnify,Math.min(w,h)/238));
 mini=Math.min(230,Math.max(90,Math.min(w,h)*.245));
}
onresize=resize;resize();
canvas.onwheel=e=>{magnify=clamp(magnify-e.deltaY*.001,.75,1.47);resize()};
function ring(x,y,r,c,width=0,ratio=1){
 ctx.beginPath();ctx.ellipse(x,y,r,r*ratio,0,0,Math.PI*2);
 if(width){ctx.strokeStyle=c;ctx.lineWidth=width;ctx.stroke()}else{ctx.fillStyle=c;ctx.fill()}
}
function line(a,b,c,w){
 ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
}
function label(text,x,y,c,s=7){
 ctx.font='bold '+s+'px sans-serif';ctx.textAlign='center';ctx.lineWidth=1.6;ctx.strokeStyle='#05161dd9';ctx.strokeText(text,x,y);ctx.fillStyle=c;ctx.fillText(text,x,y);
}
// Compute shared team vision at the simulation's sight rate, including cliff occlusion.
const fog=document.createElement('canvas'),mist=fog.getContext('2d');
fog.width=fog.height=size/2;
let paintedAt=-1;
function updateFog(){
 if(paintedAt===visibilityAt)return;
 paintedAt=visibilityAt;
 mist.setTransform(.5,0,0,.5,0,0);
 mist.globalCompositeOperation='source-over';mist.clearRect(0,0,size,size);
 mist.fillStyle='rgba(5,15,31,.57)';mist.fillRect(0,0,size,size);
 mist.globalCompositeOperation='destination-out';mist.fillStyle='black';
 for(const a of units.concat(wards)){
  if(a.team||a.hp<=0)continue;
  mist.beginPath();
  for(let j=0;j<80;j++){
   const t=j*Math.PI/40,dx=Math.cos(t),dy=Math.sin(t);
   let k=1;
   for(;k<a.vision;k+=3)if(!free(a.x+dx*k,a.y+dy*k,0,false)){k+=5;break}
   mist.lineTo(a.x+dx*k,a.y+dy*k);
  }
  mist.closePath();mist.fill();
 }
}
const heroRects=[
 [[0,0,346,349],[350,0,317,349],[686,0,327,345],[1036,0,412,346]],
 [[0,351,321,341],[332,352,318,341],[666,350,330,342],[1002,347,446,347]],
 [[0,695,327,391],[332,696,338,380],[672,696,325,376],[1001,696,447,390]]
];
const armyRects=[[25,8,344,393],[447,4,351,396],[845,54,408,320],[25,412,344,400],[447,412,351,398],[845,475,408,313],[0,820,397,429],[399,821,444,401],[844,912,410,269]];
const structures=[[457,374,300,418],[814,381,440,409],[457,795,300,418],[814,798,440,422]];
function drawUnit(a){
 const x=a.x,y=a.y,t=a.type,c=a===player?'#81ef64':colors[a.team];
 const swinging=a.swing>clock;
 const frame=swinging?3:a.moving?1+Math.floor(clock*7)%2:0;
 const img=a.hero?champions:a.building?sprites:army;
 const rect=a.hero?heroRects[a.id][frame]:a.building?structures[a.team*2+(t==='core'?1:0)]:
  armyRects[a.team*3+(t==='caster'||t==='drake'?1:t==='cannon'?2:0)];
 const height=unitHeight(a),width=height*rect[2]/rect[3];
 ring(x,y-1,a.r*1.26,'#02081242',0,.48);
 ring(x,y-1,a.r*.93,'#02081261',0,.37);
 if(a.hero||a===lock)ring(x,y,a.r*1.6,c,a===player||a===lock?1.2:.6,.56);
 if(a.buff>clock||a===player&&recall){
  ring(x,y-15,22,'#7cfdfc33');ring(x,y-15,22,'#a4fffcbb',1);
 }
 if(a===player&&recall)ring(x,y,18+(recall-clock)*8,'#91ffff',1.2,.62);
 if(a===player)ring(x,y,17+Math.sin(clock*4),'#ceffbe99',.55,.53);
 ctx.save();ctx.translate(x,y+2+(a.moving?Math.sin(clock*16+a.offset):0));
 if(!a.building)ctx.scale(a.castUntil>clock?a.castFace:a.face,1);
 if(a.flash>0)ctx.globalAlpha=.93;
 const shift=swinging&&a.hero?width*.11:swinging&&!a.building?3:0;
 ctx.drawImage(img,...rect,-width/2+shift,-height,width,height);ctx.restore();
 if(a.wind&&a.building)line(point(x,y-height*.77),point(a.wind.b.x,a.wind.b.y-8),colors[a.team]+'cc',.9);
 if(a.hero&&a.flame>clock)ring(x,y,16,'#ff8a2b',1.25,.48);
}
function drawHealth(a,bars){
 const {x,y}=a,height=unitHeight(a),c=a===player?'#87ef55':colors[a.team];
 if(a.hero||a.building||a.monster||a.hp<a.max){
  const scale=clamp(2.15/zoom,.75,1.42);
  const bw=(a.hero?37:a.building?46:a.monster?37:17)*scale,bh=(a.hero||a.building?3.6:2)*scale;
  let by=y-height-4*scale;
  if(a.hero||a.building){
   while(bars.some(b=>Math.abs(b.y-by)<14*scale&&Math.abs(b.x-x)<(bw+b.w)/2+7*scale))by-=15*scale;
   bars.push({x,y:by,w:bw});
  }
  ctx.fillStyle='#020811ed';ctx.fillRect(x-bw/2-1,by-1,bw+2,bh+2);
  ctx.fillStyle=c;ctx.fillRect(x-bw/2,by,bw*a.hp/a.max,bh);
  if(a.hero){
   for(let n=1;n<10;n++){ctx.fillStyle='#0007';ctx.fillRect(x-bw/2+n*bw/10,by,.45,bh)}
   ctx.fillStyle='#071322';ctx.fillRect(x-bw/2-7*scale,by-2*scale,7*scale,8*scale);
   label(a.lv,x-bw/2-3.5*scale,by+4*scale,'#fff4bc',5.6*scale);
   label(a===player?'▼ '+heroes[a.id].name:heroes[a.id].name,x,by-2.8*scale,a===player?'#fff5ae':'white',6.4*scale);
   if(a.stun>clock)label('眩晕',x,y-21,'#ffdf6d',7.5);
  }
  if(a.building&&protectedSite(a))label('◆ 保护中',x,by-3,'#ffe59f',6*scale);
 }
}
function mapTop(){return w<1050||matchMedia('(pointer:coarse)').matches?54:h-mini-14}
function minimap(){
 const x=w-mini-13,y=mapTop(),s=mini/size;
 ctx.save();ctx.translate(x,y);ctx.drawImage(map,0,0,mini,mini);ctx.drawImage(fog,0,0,mini,mini);
 ctx.fillStyle='#04111b44';ctx.fillRect(0,0,mini,mini);
 ctx.lineWidth=2;ctx.strokeStyle='#d6b677';ctx.strokeRect(0,0,mini,mini);
 for(const a of units)if(a.hp>0&&a.seen&&a!==player){
  const r=a.hero?4:a.type==='core'?5:a.building?3:a.monster?2.5:1.3;
  ring(a.x*s,a.y*s,r+1,'#001427');ring(a.x*s,a.y*s,r,colors[a.team]);
 }
 for(const p of wards)ring(p.x*s,p.y*s,2.5,'#76f39d');
 if(player.hp>0){ring(player.x*s,player.y*s,5,'#90ff75');ring(player.x*s,player.y*s,5,'white',1.4)}
 ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.strokeRect(camX*s,camY*s,w/zoom*s,h/zoom*s);ctx.restore();
}
function arrowGuide(a,p,width,c){
 const len=dist(a,p);if(len<2)return;
 ctx.save();ctx.translate(a.x,a.y);ctx.rotate(Math.atan2(p.y-a.y,p.x-a.x));
 const tip=Math.min(len*.35,9);
 ctx.beginPath();ctx.moveTo(0,-width);ctx.lineTo(len-tip,-width);
 ctx.lineTo(len-tip,-width-3);ctx.lineTo(len,0);ctx.lineTo(len-tip,width+3);
 ctx.lineTo(len-tip,width);ctx.lineTo(0,width);ctx.closePath();
 ctx.fillStyle=c+'44';ctx.fill();ctx.strokeStyle=c;ctx.lineWidth=.95;ctx.stroke();
 ctx.restore();
}
function reticle(u,c){
 const r=u.r+5+Math.sin(clock*7);
 ring(u.x,u.y,r,c+'44');ring(u.x,u.y,r,c,1.1);
 for(let j=0;j<4;j++){
  const x=Math.cos(j*Math.PI/2),y=Math.sin(j*Math.PI/2);
  line(point(u.x+x*(r-4),u.y+y*(r-4)),point(u.x+x*(r+4),u.y+y*(r+4)),c,1.8);
 }
}
function aimGuide(){
 const a=player,i=preview;
 if(keys[' ']&&a.hp>0)ring(a.x,a.y,a.range,'#8cffc9',.8);
 if(i===null||a.hp<=0){put('aimHint','');return}
 const {end,b,theta,range,error}=skillPlan(i,aimPosition(i));
 const issue=dragCast?.cancelled?'松手取消':i===3&&a.lv<4?'4 级解锁':cd[i]>clock?'技能冷却中':a.mp<costs[i]?'法力不足':error;
 const c=issue?'#ff996c':'#7bffff';
 const name=heroes[choice].skills[i]||extra[i-4];
 const action=dragCast?'松手施放 · 拖回取消':clickCast?'左键施放 · 右键取消':'松键施放 · 右键取消';
 put('aimHint',name+'　'+(issue||(i===1?'已锁定　':'')+action));
 $('aimHint').classList.toggle('warn',!!issue);
 ctx.save();ctx.lineJoin='round';
 ring(a.x,a.y,range,'#063b5740');
 ring(a.x,a.y,range,'#00182894',1.7);
 ring(a.x,a.y,range,c+'c4',.8);
 if(i===0&&choice===0){
  ctx.beginPath();ctx.moveTo(a.x,a.y);
  for(let j=0;j<=56;j++){
   const t=theta-arcHalf+j*arcHalf/28,dx=Math.cos(t),dy=Math.sin(t);
   let k=0;
   while(k<range&&free(a.x+dx*(k+2),a.y+dy*(k+2),0,false))k+=2;
   ctx.lineTo(a.x+dx*k,a.y+dy*k);
  }
  ctx.closePath();ctx.fillStyle=c+'55';ctx.fill();ctx.strokeStyle=c;ctx.lineWidth=1.2;ctx.stroke();
  for(const u of units)if(u.team&&u.seen&&u.hp>0&&!u.building&&inSector(a,u,theta))reticle(u,'#ffdb63');
 }else if(i===0){
  for(const offset of choice===1?arrowAngles:[0]){
   const p=point(a.x,a.y),t=theta+offset,width=choice===1?2:6;
   const stop=traceShot(p,Math.cos(t),Math.sin(t),range,width,true);
   arrowGuide(a,p,width,c);
   if(choice===2){ring(p.x,p.y,orbRadius,c+'22');ring(p.x,p.y,orbRadius,c,1)}
   if(stop?.unit)reticle(stop.unit,'#ffdc62');
   else if(stop)ring(p.x,p.y,4,'#ff8751',1.4);
  }
 }else if(i===1){
  for(const u of units)if(u.team&&u.seen&&!u.building&&u.hp>0&&dist(a,u)<=range+u.r&&straight(a,u,0,false)){
   ring(u.x,u.y,u.r+3,'#fff4b0aa',.9);
  }
  if(b){line(a,b,c,1.4);reticle(b,issue?c:'#ffcf44')}
 }else{
  const radius=i===3?rRadius[choice]:i===7?10:a.r;
  if(i===2||i===5)arrowGuide(a,end,4,c);
  else{ctx.setLineDash([3,3]);line(a,end,c,.95);ctx.setLineDash([])}
  ring(end.x,end.y,radius,c+'33');ring(end.x,end.y,radius,c,1.1);ring(end.x,end.y,2,c);
  if(i===2&&choice!==1){
   const p=choice===0?end:a;
   ring(p.x,p.y,choice===0?48:52,c+'ac',.9);
  }
 }
 ctx.restore();
}
function render(){
 if(!map.naturalWidth)return;
 const d=canvas.width/w;ctx.setTransform(d,0,0,d,0,0);
 const vw=w/zoom,vh=h/zoom;
 camX=clamp(player.x-vw/2,0,size-vw);camY=clamp(player.y-vh*.53,0,size-vh);
 ctx.save();ctx.scale(zoom,zoom);ctx.translate(-camX+(Math.random()-.5)*shake,-camY+(Math.random()-.5)*shake);
 ctx.drawImage(map,0,0,size,size);
 ctx.fillStyle='#112d361f';ctx.fillRect(0,0,size,size);
 for(const [x,y,rx,ry] of grass){
  ring(x,y,rx,'#14350a70',0,ry/rx);
  if(ry>rx){
   for(let j=-1;j<=1;j++)ctx.drawImage(army,...armyRects[8],x-rx-4,y+j*ry*.69-18,rx*2+8,26);
  }else ctx.drawImage(army,...armyRects[8],x-rx,y-ry*1.73,rx*2,ry*2.51);
 }
 updateFog();ctx.drawImage(fog,0,0,size,size);
 for(const a of buildings)if(a.hp>0&&a.team&&dist(a,player)<228){
  ring(a.x,a.y,a.range+player.r,'#ff442118');ring(a.x,a.y,a.range+player.r,'#ff604ebf',.9);
 }
 for(const u of wards){ring(u.x,u.y,7,'#6dffd7',1,.48);label('◉',u.x,u.y,'#80ffdf',11)}
 for(const z of zones){
  const c=z.a.team?'#ff4848':heroes[z.a.id].color;
  ring(z.p.x,z.p.y,z.r,c+'33');ring(z.p.x,z.p.y,z.r,c,.9);
  ring(z.p.x,z.p.y,z.r*clamp(1-(z.at-clock)/.72,0,1),c,1);
 }
 if(dest&&!lock&&player.path){
  let last=player;
  ctx.setLineDash([2,4]);
  for(const p of player.path){line(last,p,'#acffecd9',.9);last=p}
  ctx.setLineDash([]);ring(dest.x,dest.y,7,'#affecc',1.4,.65);
 }
 aimGuide();
 const visible=u=>u.x>camX-75&&u.x<camX+vw+75&&u.y>camY-35&&u.y<camY+vh+96;
 const onScreen=units.filter(u=>u.hp>0&&u.seen&&visible(u)).sort((a,b)=>a.y-b.y);
 for(const u of onScreen)drawUnit(u);
 const bars=[];
 for(let i=onScreen.length-1;i>=0;i--)drawHealth(onScreen[i],bars);
 for(const s of shots)if(s.a.seen||s.b?.seen){
  const dx=s.b?s.b.x-s.x:s.dx,dy=s.b?s.b.y-s.y:s.dy;
  const length=Math.hypot(dx,dy)||1;
  const x=s.x,y=s.y-(s.a.building?12+length*.24:s.b?9:0);
  const tail=point(x-dx*16/length,y-dy*16/length);
  if(s.guided||s.orb){
   ring(x,y,12,s.color+'44');ring(x,y,7,s.color,1.5);
   line(point(x-dx*26/length,y-dy*26/length),point(x,y),s.color+'77',5);
  }
  line(tail,point(x,y),s.color+'66',3);
  line(tail,point(x,y),s.color,1.1);
  ring(x,y,5,s.color+'66');ring(x,y,2.9,s.color);ring(x,y,1.4,'white');
 }
 for(const f of fx){
  const k=f.life/f.total;ctx.globalAlpha=k;
  if(f.theta!==undefined){
   ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.theta);
   ctx.globalCompositeOperation='lighter';
   for(let j=0;j<3;j++){
    ctx.beginPath();ctx.arc(0,0,qRange[0]*(1-k*.38)-j*7,-arcHalf,arcHalf*(1-k));
    ctx.strokeStyle=j===1?'#ffffff':f.c;ctx.lineWidth=j===1?2:6;ctx.stroke();
   }
   ctx.restore();
  }else if(f.text)label(f.text,f.x,f.y-(1-k)*30,f.c,10);
  else if(f.to){line(f,f.to,f.c,6*k);line(f,f.to,'white',1.6*k)}
  else{
   if(f.r>=40){
    ctx.save();ctx.translate(f.x,f.y);ctx.rotate(k*5);
    ctx.globalCompositeOperation='lighter';
    for(let i=0;i<3;i++){
     ctx.rotate(Math.PI*2/3);ctx.beginPath();ctx.arc(0,0,f.r*(1-k*.66),0,1.54);
     ctx.strokeStyle=f.c;ctx.lineWidth=5*k;ctx.stroke();
     ctx.beginPath();ctx.arc(0,0,f.r*(1-k*.66),.3,1.54);
     ctx.strokeStyle='#f4ffff';ctx.lineWidth=1.3*k;ctx.stroke();
    }
    ctx.restore();
   }
   ring(f.x,f.y,f.r*(1-k*.78),f.c+'37');ring(f.x,f.y,f.r*(1-k*.78),f.c,3.8*k);
   for(let i=0;i<12;i++)ring(f.x+Math.cos(i*2.4)*f.r*(1-k),f.y+Math.sin(i*2.4)*f.r*(1-k),2*k,f.c);
  }
 }
 ctx.restore();minimap();updateHud();
}
let last=performance.now();
function frame(now){
 let dt=Math.min(.10,(now-last)/1000);last=now;
 if(mode==='play'){
  while(dt>0&&mode==='play'){tick(Math.min(.033,dt));dt-=.033}
  render();
 }
 requestAnimationFrame(frame);
}
$('start').onclick=async()=>{
 $('start').textContent='载入战场…';
 try{await ready;start();$('start').textContent='进入战场　⟫'}catch(e){$('start').textContent='重新载入';$('start').onclick=()=>location.reload();console.error(e)}
};
requestAnimationFrame(frame);
