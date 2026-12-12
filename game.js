'use strict';
const $=id=>document.getElementById(id), canvas=$('field'), ctx=canvas.getContext('2d');
const map=new Image(), sprites=new Image();
map.src='map.jpg'; sprites.src='units.png';
const heroes=[
 {name:'凌霄',role:'战士 · 突进收割',pic:'dawn',color:'#4ffaff',hp:1200,range:108,atk:88,rate:.64,skills:['横扫','御风','突刺','雷暴']},
 {name:'烬羽',role:'射手 · 远程速攻',pic:'ember',color:'#ffad40',hp:840,range:310,atk:65,rate:.47,skills:['连射','疾风','翻滚','箭雨']},
 {name:'夜弦',role:'法师 · 范围控制',pic:'moon',color:'#df8dff',hp:900,range:265,atk:79,rate:.72,skills:['星爆','月华','闪烁','天陨']}
];
const desc=[
 ['横扫周围敌人并回血','获得减伤与加速','向前冲锋，重创落点敌人','身边大范围雷暴，眩晕敌人'],
 ['向附近目标连射三箭','加速并提高攻速','快速位移并刷新普攻','目标区域降下火雨'],
 ['引爆目标区域并减速','回复生命并短暂减伤','瞬移并在原地引爆法阵','召唤陨星，造成伤害和眩晕']
];
const colors=['#4fdcff','#ff515e'],size=3000;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y), clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const point=(x,y)=>({x,y}), blue=point(255,2670), red=point(2740,250);
const paths=[
 [blue,point(186,2350),point(186,585),point(235,400),point(360,275),point(580,215),point(2500,215),red],
 [blue,red],
 [blue,point(555,2740),point(2350,2740),point(2570,2670),point(2750,2480),point(2815,2250),point(2815,530),red]
];
let mode='lobby',choice=0,audio,muted=false,units,player,bases,gold,kills,deaths,cs,scores,clock,wave,fx,shots,cd,keys,dest,lock,stick,aim,bannerUntil,recall,orbs;
let w,h,zoom,camX,camY,mini,shake=0;
function resize(){
 w=innerWidth; h=innerHeight;
 const d=Math.min(devicePixelRatio,2);
 canvas.width=w*d; canvas.height=h*d;
 zoom=Math.min(Math.max(w/1420,h/920,.58),Math.min(w,h)/520);
 mini=Math.min(198,Math.max(90,Math.min(w,h)*.22));
}
onresize=resize;resize();
function tone(freq,duration=.14,end=freq*1.5,vol=.035){
 if(!audio||muted)return;
 const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;
 o.type='triangle';o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(end,t+duration);
 g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
 o.connect(g).connect(audio.destination);o.start();o.stop(t+duration);
}
function soundIcon(){
 $('sound').innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9h4l5-4v14l-5-4H3z"/><path d="'+(muted?'M16 9l6 6m0-6-6 6':'M16 8q4 4 0 8m3-11q7 7 0 14')+'"/></svg>';
}
soundIcon();
$('sound').onclick=()=>{muted=!muted;soundIcon();tone(500)};
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.().catch(()=>{});
function choose(i){
 choice=i;const a=heroes[i];$('art').style.backgroundImage='url('+a.pic+'.jpg)';
 $('caption').innerHTML='<strong>'+a.name+'</strong>　 /　'+a.role;
 [...$('roster').children].forEach((e,j)=>e.className=i===j?'chosen':'');
 tone(330+i*100);
}
heroes.forEach((a,i)=>{
 const b=document.createElement('button');b.style.backgroundImage='url('+a.pic+'.jpg)';b.title=a.name;b.setAttribute('aria-label',a.name);b.onclick=()=>choose(i);$('roster').append(b);
});
choose(0);
for(let i=0;i<42;i++){
 let e=document.createElement('i'),s=Math.random()*3;
 e.style.cssText='left:'+Math.random()*90+'%;width:'+s+'px;height:'+s+'px;animation-delay:-'+Math.random()*10+'s';
 $('motes').append(e);
}
const instructions='WASD 或点击地面移动，点击敌人锁定追击<br>靠近自动普攻，Q W E R 施放技能，B 回城<br>触屏用左侧摇杆移动，点右侧技能自动瞄准<br>点击小地图赶路，点击金币购买装备<br>跟随小兵推掉一路防御塔，再摧毁敌方水晶';
function dialog(title,info,action,fn,back=true){
 $('modal').hidden=false;$('title').textContent=title;$('info').innerHTML=info;
 $('go').textContent=action;$('go').onclick=()=>{$('modal').hidden=true;fn()};$('back').hidden=!back;
}
$('guide').onclick=()=>dialog('操作指南',instructions,'知道了',()=>{},false);
$('back').onclick=()=>{
 mode='lobby';$('lobby').hidden=false;$('modal').hidden=$('hud').hidden=$('pause').hidden=true;
};
function pause(){
 if(mode==='paused')return $('go').click();
 if(mode!=='play')return;
 mode='paused';keys={};stick=point(0,0);$('stick').firstChild.style.transform='';
 dialog('已暂停',instructions,'继续战斗',()=>mode='play');
}
$('pause').onclick=pause;
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')pause()});
function banner(str,time=2.4){$('notice').textContent=str;bannerUntil=clock+time}
function spawn(team,type,pos,hp,atk,range,rate,lane=1,id=0,offset=0){
 const route=team?[...paths[lane]].reverse():paths[lane];
 const u={...pos,team,type,hp,max:hp,atk,range,rate,lane,id,route,offset,next:1,wait:0,face:team?-1:1,
  hero:type==='hero',building:type==='tower'||type==='core',lv:1,xp:0,stun:0,slow:0,buff:0,skill:2,flash:0};
 units.push(u);return u;
}
function start(){
 if(window.AudioContext){audio??=new AudioContext();audio.resume()}
 tone(196,.6,784,.1);
 $('lobby').hidden=$('modal').hidden=$('store').hidden=true;$('hud').hidden=$('pause').hidden=false;
 mode='play';units=[];bases=[];fx=[];shots=[];scores=[0,0];kills=deaths=cs=clock=wave=recall=0;gold=150;
 keys={};cd=[0,0,0,0,0];stick=point(0,0);dest=lock=aim=null;shake=0;
 orbs=[[890,1520],[1550,650],[2320,1360],[1540,2280]].map(([x,y])=>({x,y,ready:0}));
 for(let t=0;t<2;t++){
  const home=t?red:blue;
  bases.push(spawn(t,'core',home,2950,110,310,1));
  const towers=t?[[1800,215],[885,215],[2360,620],[1910,1065],[2815,1195],[2815,2110]]:
                 [[186,1680],[186,815],[650,2285],[1095,1850],[1210,2740],[2110,2740]];
  towers.forEach(([x,y],i)=>spawn(t,'tower',{x,y},1320,117,337,1.05,Math.floor(i/2)));
  [0,0,1,2,2].forEach((lane,i)=>{
   const mine=!t&&i===2,id=mine?choice:[0,2,1,0,1][i],a=heroes[id];
   const u=spawn(t,'hero',point(home.x+(i-2)*40,home.y+(i-2)*28),a.hp+(mine?190:0),a.atk*(mine?1.22:.82),a.range,a.rate,lane,id,(i%2?1:-1)*32);
   if(mine)player=u;
  });
 }
 $('bar').replaceChildren();$('tip').textContent='';
 [...heroes[choice].skills,'回城'].forEach((s,i)=>{
  const b=document.createElement('button');b.style.setProperty('--c',['#0b9eae','#188153','#276cce','#ad53c8','#9f7837'][i]);
  b.innerHTML='<b>'+['✧','❖','➤','✹','⌂'][i]+'</b>'+'QWERB'[i]+' '+s+'<em hidden></em>';
  b.onpointerdown=e=>{e.preventDefault();cast(i)};
  b.onmouseenter=()=>$('tip').textContent=desc[choice][i]||'引导 2 秒传回基地，移动或受伤会打断';
  b.onmouseleave=()=>$('tip').textContent='';$('bar').append(b);
 });
 banner('沿中路向右上推进　·　靠近敌人自动攻击',5);
}
$('start').onclick=start;
$('shop').onclick=()=>$('store').hidden=!$('store').hidden;
[['锋刃　攻击 +22',240],['曜甲　生命 +300',210],['灵药　回复 400',90]].forEach(([label,price],i)=>{
 const b=document.createElement('button');b.textContent=label+'　◇ '+price;
 b.onclick=()=>{
  if(mode!=='play'||player.hp<=0)return;
  if(gold<price)return banner('金币不足');
  if(i===0)player.atk+=22;
  if(i===1){player.max+=300;player.hp+=300}
  if(i===2)player.hp=Math.min(player.max,player.hp+400);
  gold-=price;tone(880);banner(label);$('store').hidden=true;
 };$('store').append(b);
});
function effect(p,r,c,text='',life=.5,to=null){
 fx.push({x:p.x,y:p.y,r,c,text,life,total:life,to});
}
function blocked(u){
 return u.type==='core'&&[0,1,2].every(l=>units.some(v=>v.hp>0&&v.team===u.team&&v.type==='tower'&&v.lane===l));
}
function hit(src,u,n){
 if(u.hp<=0||mode!=='play')return;
 if(blocked(u)){if(src===player)banner('先摧毁任意一路的两座防御塔');return}
 if(u.buff>clock&&u.id!==1)n*=.45;
 if(u===player){recall=0;shake=Math.max(shake,2);tone(110,.1,52)}
 u.hp-=n;u.flash=.1;
 if(src===player||u===player)effect(point(u.x+Math.random()*26-13,u.y-80),0,u===player?'#ff8181':'#fff1ac',Math.round(n),.62);
 if(u.hp>0)return;
 effect(u,100,colors[u.team]);
 if(u.type==='core'){
  mode='over';tone(u.team?396:220,1.3,u.team?1200:50,.14);
  dialog(u.team?'胜 利':'战 败',timeStr()+'　·　'+scores.join(' / ')+'<br>击杀 '+kills+'　阵亡 '+deaths+'　补刀 '+cs,'再来一局',start);return;
 }
 if(u.hero){
  scores[src.team]++;u.respawn=clock+7+u.lv*.55;
  if(u===player){deaths++;lock=dest=null;recall=0}
  if(src===player){kills++;banner('击败了 '+heroes[u.id].name);tone(590,.45,1110)}
 }
 if(u.building)banner((u.team?'敌方':'我方')+'防御塔已被摧毁');
 if(u.team&&(src===player||dist(u,player)<440||u.building)){
  const coin=u.building?145:u.hero?185:src===player?36:12;
  gold+=coin;player.xp+=u.hero||u.building?75:17;
  if(src===player&&!u.hero&&!u.building)cs++;
  if(dist(u,player)<530)effect(point(u.x,u.y-38),0,'#ffdb60','+'+coin+' 金',.9);
  if(player.xp>=player.lv*30+65&&player.lv<15){
   player.xp=0;player.lv++;player.max+=95;player.atk+=9;if(player.hp>0)player.hp+=95;
   effect(player,130,'#ffec85');banner('等级提升　✦　Lv. '+player.lv);
  }
 }
}
function target(a,r){
 let best=null,rank=Infinity;
 for(const b of units){
  if(a.team===b.team||b.hp<=0)continue;
  const d=dist(a,b);if(d>r+(b.building?46:0))continue;
  const score=d+(a.building&&b.hero?450:0)-(a===player&&b.hero?140:0);
  if(score<rank){best=b;rank=score}
 }
 return best;
}
function blast(a,p,r,damage,stun=0){
 const c=heroes[a.id].color;
 effect(p,r,c);effect(p,r*.8,'#fff', '',.28);
 for(const u of units)if(u.team!==a.team&&u.hp>0&&dist(u,p)<r+16){
  hit(a,u,damage*(u.building?.45:1));
  if(!u.building){u.stun=clock+stun;u.slow=clock+1.4}
 }
}
function cast(i){
 const a=player;
 if(mode!=='play'||a.hp<=0||a.stun>clock||cd[i]>clock)return;
 const b=lock?.hp>0&&dist(a,lock)<480?lock:target(a,440);
 const dir=movement(), fromMouse=aim&&point(aim.x/zoom+camX,aim.y/zoom+camY);
 let p=b||fromMouse||dest||red;
 if(i===2)p=dir.x||dir.y?point(a.x+dir.x*190,a.y+dir.y*190):fromMouse||dest||b||red;
 const theta=Math.atan2(p.y-a.y,p.x-a.x),len=Math.min(dist(a,p),i===2?215:405);
 const end=point(clamp(a.x+Math.cos(theta)*len,40,2960),clamp(a.y+Math.sin(theta)*len,40,2960));
 const dmg=a.atk,c=heroes[choice].color;
 if(i===0&&choice===1&&!b)return banner('射程内没有敌人',1);
 cd[i]=clock+[3.3,9,5,19,3][i];recall=0;tone([420,520,710,170,320][i],.36,i===3?960:140,.085);
 if(i===0){
  if(choice===0){blast(a,a,200,dmg*2);a.hp=Math.min(a.max,a.hp+95)}
  if(choice===1)for(let j=0;j<3;j++)shots.push({a,b,x:a.x-j*20,y:a.y-j*28,n:dmg*.94,color:c});
  if(choice===2)blast(a,end,155,dmg*2.25);
 }else if(i===1){
  a.buff=clock+3.4;if(choice===2)a.hp=Math.min(a.max,a.hp+250);effect(a,95,c);
 }else if(i===2){
  if(choice===2)blast(a,a,150,dmg*1.5);
  effect(a,0,c,'',.3,end);Object.assign(a,end);dest=lock=null;a.wait=0;
  if(!choice)blast(a,a,137,dmg*1.65);
 }else if(i===3){
  const center=choice?end:a;blast(a,center,choice?230:260,dmg*4.3,choice===1?0:1.5);
  for(let j=0;j<15;j++){
   const x=center.x+Math.cos(j*2.4)*j*13,y=center.y+Math.sin(j*2.4)*j*13;
   effect(point(x+60,y-310),0,c,'',.3+j*.032,point(x,y));
  }
  shake=8;
 }else{dest=lock=null;recall=clock+2}
}
function movement(){return point((keys.d?1:0)-(keys.a?1:0)+stick.x,(keys.s?1:0)-(keys.w?1:0)+stick.y)}
onkeydown=e=>{
 const k=e.key.toLowerCase();if(k==='escape'&&!e.repeat)return pause();
 if(mode!=='play')return;
 keys[k]=true;let i='qwerb'.indexOf(k);if(i>=0&&!e.repeat)cast(i);
 if(k==='p'&&!e.repeat)$('shop').click();
};
onkeyup=e=>{if(keys)keys[e.key.toLowerCase()]=false};
onblur=()=>keys={};
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointermove=e=>{if(e.pointerType==='mouse')aim=point(e.clientX,e.clientY)};
canvas.onpointerdown=e=>{
 if(mode!=='play'||player.hp<=0)return;
 const x=e.clientX,y=e.clientY;recall=0;lock=null;$('store').hidden=true;
 if(x>w-mini-13&&y>mapTop()&&y<mapTop()+mini){
  dest=point((x-w+mini+13)*size/mini,(y-mapTop())*size/mini);
 }else{
  dest=point(camX+x/zoom,camY+y/zoom);
  lock=units.find(u=>u.team&&u.hp>0&&dist(dest,point(u.x,u.y-30))<(u.building?70:54));
 }
 effect(dest,45,lock?'#ff6655':'#96ffcd','',.36);
};
const pad=$('stick');
function drag(e){
 const r=pad.getBoundingClientRect(),x=e.clientX-r.left-54,y=e.clientY-r.top-54,d=Math.max(36,Math.hypot(x,y));
 stick=point(x/d,y/d);pad.firstChild.style.transform='translate('+36*stick.x+'px,'+36*stick.y+'px)';
}
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);drag(e)};
pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))drag(e)};
pad.onlostpointercapture=()=>{stick=point(0,0);pad.firstChild.style.transform=''};
function walk(a,p,s){
 const d=dist(a,p);if(d<1)return;
 const f=Math.min(1,s/d);
 a.face=p.x>=a.x?1:-1;
 a.x=clamp(a.x+(p.x-a.x)*f,40,2960);a.y=clamp(a.y+(p.y-a.y)*f,40,2960);a.moving=true;
}
function advance(a,step){
 const p=a.route[a.next],q=point(p.x+a.offset,p.y+a.offset*.65);
 if(dist(a,q)<65&&a.next<a.route.length-1)a.next++;
 else walk(a,q,step);
}
function tick(dt){
 clock+=dt;gold+=dt*3;
 if(wave<=clock){
  wave=clock+13;
  for(let t=0;t<2;t++)for(let l=0;l<3;l++)for(let j=0;j<4;j++){
   const u=spawn(t,'soldier',bases[t],238+clock*.45,26+clock*.06,j===3?185:58,1,l,0,(j-1.5)*29);
   u.x+=u.offset;u.y+=u.offset;u.stun=clock+j*.22;
  }
 }
 units=units.filter(a=>a.hp>0||a.hero);
 for(const a of units){
  if(mode!=='play')break;
  if(a.hp<=0){
   if(a.hero&&a.respawn<=clock){
    a.hp=a.max;a.next=1;a.x=bases[a.team].x;a.y=bases[a.team].y;
    if(a===player){dest=lock=null;banner('已复活')}
   }continue;
  }
  a.moving=false;a.flash-=dt;a.wait-=dt;
  if(a.stun>clock)continue;
  if(a.hero)a.hp=Math.min(a.max,a.hp+(dist(a,bases[a.team])<210?230:4)*dt);
  const step=(a===player?255:a.hero?157:122)*dt*(a.slow>clock?.64:1)*(a.buff>clock?1.38:1);
  let b;
  if(a===player){
   const v=movement();
   if(v.x||v.y){dest=lock=null;walk(a,point(a.x+100*v.x,a.y+100*v.y),step)}
   if(lock){
    if(lock.hp<=0)lock=dest=null;
    else if(dist(a,lock)>a.range+(lock.building?40:0))walk(a,lock,step);
    else b=lock;
   }else if(dest){walk(a,dest,step);if(dist(a,dest)<9)dest=null}
   if(a.moving)recall=0;
   if(recall){
    if(clock>=recall){a.x=blue.x;a.y=blue.y;recall=0}
    continue;
   }
   for(const o of orbs)if(o.ready<=clock&&dist(o,a)<67){
    o.ready=clock+30;a.hp=Math.min(a.max,a.hp+320);gold+=65;effect(a,105,'#6affb1');banner('拾取灵泉　+320 生命　+65 金币');
   }
   b=b||target(a,a.range);
  }else{
   b=target(a,a.building?a.range:Math.max(a.range,a.hero?305:156));
   if(b&&dist(a,b)>a.range+(b.building?46:0)){
    if(!a.building)walk(a,b,step);continue;
   }
   if(!b&&!a.building)advance(a,step);
  }
  if(!b||a.wait>0)continue;
  a.face=b.x>a.x?1:-1;
  a.wait=a.rate*(a.buff>clock&&a.id===1?.48:1);
  if(a.hero&&a!==player&&a.skill<clock){
   a.skill=clock+6;blast(a,b,106,a.atk*1.05);
  }
  const color=a.hero?heroes[a.id].color:colors[a.team];
  if(a.range<150){
   effect(point(a.x,a.y-28),0,color,'',.17,point(b.x,b.y-27));hit(a,b,a.atk);
  }else shots.push({a,b,x:a.x,y:a.y-(a.building?74:26),n:a.atk,color});
  if(a===player)tone(300,.11,80);
 }
 for(const s of shots){
  const p=point(s.b.x,s.b.y-22),d=dist(p,s),step=dt*850;
  if(d<=step||s.b.hp<=0){s.done=true;hit(s.a,s.b,s.n)}
  else{s.x+=(p.x-s.x)*step/d;s.y+=(p.y-s.y)*step/d}
 }
 shots=shots.filter(s=>!s.done);fx=fx.filter(f=>(f.life-=dt)>0);shake*=.86;
}
function ring(x,y,r,c,width=0,ratio=1){
 ctx.beginPath();ctx.ellipse(x,y,r,r*ratio,0,0,Math.PI*2);
 if(width){ctx.strokeStyle=c;ctx.lineWidth=width;ctx.stroke()}else{ctx.fillStyle=c;ctx.fill()}
}
function label(text,x,y,c,s=15){
 ctx.font='bold '+s+'px sans-serif';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#05161dd9';ctx.strokeText(text,x,y);ctx.fillStyle=c;ctx.fillText(text,x,y);
}
const crops=[[0,0,415,374],[422,0,406,372],[840,0,414,380],[50,448,315,315],[457,374,300,418],[814,381,440,409],[50,864,315,323],[457,795,300,418],[814,798,440,422]];
function drawUnit(u){
 const x=u.x,y=u.y,t=u.type,c=u===player?'#64ffa2':colors[u.team];
 const idx=u.hero?u.id:3+u.team*3+['soldier','tower','core'].indexOf(t);
 const rect=crops[idx],height=u.hero?89:t==='tower'?154:t==='core'?188:45,width=height*rect[2]/rect[3];
 const bob=u.moving?Math.sin(clock*17+u.offset)*3:0;
 ring(x,y,width*.43,'#0008',0,.42);
 if(u.hero||u===lock)ring(x,y,width*.45,c,3,.48);
 if(u.buff>clock||u===player&&recall)ring(x,y-36,58,'#88fffc99',4);
 if(u===player)ring(x,y,50+Math.sin(clock*5)*5,'#beffb9aa',1,.5);
 ctx.save();ctx.translate(x,y+8+bob);
 if(!u.building)ctx.scale(u.face,1);
 if(u.flash>0)ctx.globalAlpha=.72;
 const lunge=u.wait>u.rate-.12&&!u.building?7:0;
 ctx.drawImage(sprites,...rect,-width/2+lunge,-height,width,height);ctx.restore();
 const bw=u.hero?83:u.building?112:35,bh=u.hero||u.building?8:4,by=y-height-6;
 ctx.fillStyle='#000d';ctx.fillRect(x-bw/2-2,by-2,bw+4,bh+4);ctx.fillStyle=c;ctx.fillRect(x-bw/2,by,bw*u.hp/u.max,bh);
 if(u.hero)label(u===player?'▼ 你  Lv.'+u.lv:heroes[u.id].name,x,by-7,u===player?'#fff6aa':'white',15);
 if(t==='core')label(blocked(u)?'水晶 · 保护中':'基地水晶',x,by-9,'white');
}
function mapTop(){return w<800||matchMedia('(pointer:coarse)').matches?54:h-mini-14}
function minimap(){
 const x=w-mini-13,y=mapTop(),s=mini/size;
 ctx.save();ctx.translate(x,y);ctx.drawImage(map,0,0,mini,mini);ctx.fillStyle='#04111b66';ctx.fillRect(0,0,mini,mini);
 ctx.lineWidth=2;ctx.strokeStyle='#d6b677';ctx.strokeRect(0,0,mini,mini);
 for(const u of units)if(u.hp>0){
  const r=u.hero?4:u.type==='core'?6:u.building?3:1.1;
  ring(u.x*s,u.y*s,r,u===player?'#fff':colors[u.team]);
 }
 ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.strokeRect(camX*s,camY*s,w/zoom*s,h/zoom*s);ctx.restore();
}
function timeStr(){return [Math.floor(clock/60),Math.floor(clock%60)].map(v=>String(v).padStart(2,'0')).join(':')}
function render(){
 const d=canvas.width/w;ctx.setTransform(d,0,0,d,0,0);
 const vw=w/zoom,vh=h/zoom;
 camX=clamp(player.x-vw/2,0,size-vw);camY=clamp(player.y-vh*.55,0,size-vh);
 ctx.save();ctx.scale(zoom,zoom);ctx.translate(-camX+Math.random()*shake,-camY+Math.random()*shake);
 ctx.drawImage(map,0,0,size,size);
 ctx.fillStyle='#041e222d';ctx.fillRect(0,0,size,size);
 for(const a of units)if(a.building&&a.team&&a.hp>0&&dist(a,player)<560){
  ring(a.x,a.y,a.range,'#ff323214');ring(a.x,a.y,a.range,'#ff6c60bb',2);
 }
 for(const o of orbs)if(o.ready<=clock){
  ring(o.x,o.y,39,'#104539a8');ring(o.x,o.y,36,'#80ffac',3);label('✚',o.x,o.y+10+Math.sin(clock*3)*4,'#89ffba',35);
 }
 if(dest&&!lock)ring(dest.x,dest.y,19,'#9affcc',3,.6);
 const visible=u=>u.x>camX-160&&u.x<camX+vw+160&&u.y>camY-50&&u.y<camY+vh+240;
 units.filter(u=>u.hp>0&&visible(u)).sort((a,b)=>a.y-b.y).forEach(drawUnit);
 for(const s of shots){
  ring(s.x,s.y,11,s.color+'66');ring(s.x,s.y,6,s.color);ring(s.x,s.y,3,'white');
 }
 for(const f of fx){
  const k=f.life/f.total;ctx.globalAlpha=k;
  if(f.text)label(f.text,f.x,f.y-(1-k)*62,f.c,21);
  else if(f.to){
   ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(f.to.x,f.to.y);
   ctx.strokeStyle=f.c;ctx.lineWidth=13*k;ctx.stroke();ctx.strokeStyle='white';ctx.lineWidth=3*k;ctx.stroke();
  }else{
   ring(f.x,f.y,f.r*(1-k*.78),f.c+'37');ring(f.x,f.y,f.r*(1-k*.78),f.c,8*k);
   for(let i=0;i<12;i++)ring(f.x+Math.cos(i*2.4)*f.r*(1-k),f.y+Math.sin(i*2.4)*f.r*(1-k),4*k,f.c);
  }
 }
 ctx.restore();minimap();
 const msg=player.hp<=0?'阵亡　'+Math.ceil(player.respawn-clock)+' 秒后复活':recall?'回城中…':clock>bannerUntil?'':null;
 if(msg!==null)$('notice').textContent=msg;
 const score='<b style="color:#56e1ff">'+scores[0]+'</b>　 ⚔　<b style="color:#ff7474">'+scores[1]+'</b>　 '+timeStr();
 if($('score').dataset.v!==score){$('score').innerHTML=score;$('score').dataset.v=score}
 $('stats').textContent='♥ '+Math.max(0,Math.ceil(player.hp))+' / '+player.max+'　击杀 '+kills+'　阵亡 '+deaths+'　补刀 '+cs;
 $('shop').textContent='◇ '+Math.floor(gold)+' 商店';
 cd.forEach((t,i)=>{
  const e=$('bar').children[i].lastChild;e.hidden=t<=clock;
  if(!e.hidden)e.textContent=Math.ceil(t-clock);
 });
}
let last=performance.now();
function frame(now){
 let dt=Math.min(.09,(now-last)/1000);last=now;
 if(mode==='play'&&map.naturalWidth&&sprites.naturalWidth){
  while(dt>0&&mode==='play'){tick(Math.min(.033,dt));dt-=.033}
  render();
 }
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
