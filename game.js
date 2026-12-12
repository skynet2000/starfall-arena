'use strict';
const $=id=>document.getElementById(id), canvas=$('field'), ctx=canvas.getContext('2d');
const heroes=[
 {name:'凌霄',role:'战士 · 突进收割',pic:'dawn',color:'#4ffaff',hp:1250,range:33,atk:84,rate:.70,skills:['风斩','引雷','突刺','雷暴']},
 {name:'烬羽',role:'射手 · 远程速攻',pic:'ember',color:'#ffad40',hp:880,range:108,atk:64,rate:.55,skills:['散射','追焰','翻滚','箭雨']},
 {name:'夜弦',role:'法师 · 范围控制',pic:'moon',color:'#df8dff',hp:945,range:96,atk:68,rate:.74,skills:['星爆','汲月','幻步','天陨']}
];
const desc=[
 ['朝瞄准方向挥斩，命中前方扇区内的敌人并回血','锁定一名敌人，雷击减速，自身加速并减伤','向指定位置突进，击伤落点周围的敌人','在指定区域召唤雷暴，造成伤害和眩晕'],
 ['朝指定方向射出三支箭，每支命中首个目标','锁定一名敌人射出追踪箭，自身提升移速和攻速','向指定位置翻滚，重置普通攻击','向指定区域倾泻 5 波箭雨'],
 ['沿直线发射星核，命中首个敌人时爆炸并减速','锁定一名敌人，命中后短暂眩晕并汲取生命','在原地引爆法阵后向指定位置移动','延迟召唤陨星，眩晕并重创范围内敌人']
];
const colors=['#4fdcff','#ff545e','#f4bb61'];
const blue=point(106,1109),red=point(1145,105);
const paths=[
 [blue,point(70,970),point(70,721),point(70,469),point(70,242),point(95,161),point(157,111),point(237,84),point(529,84),point(760,84),point(989,84),red],
 [blue,point(244,977),point(402,823),point(535,697),point(626,605),point(731,506),point(855,384),point(1012,233),red],
 [blue,point(260,1147),point(507,1147),point(776,1147),point(982,1147),point(1077,1123),point(1147,1060),point(1181,977),point(1181,720),point(1181,475),point(1181,231),red]
];
const towerSites=[
 [[70,827],[70,504],[276,944],[454,777],[393,1147],[739,1147]],
 [[857,84],[509,84],[984,261],[805,432],[1181,391],[1181,740]]
];
const campSites=[point(300,667),point(649,281),point(937,580),point(622,937)];
const gear=[
 ['寒光刃','攻击 +18',380],['赤鳞甲','生命 +260',360],['风行靴','移速 +15',300],
 ['翡翠弓','攻速 +30%',530],['星辰杖','技能伤害 +35%',650],['永霜盾','减伤 18%',600],
 ['饮血镰','吸血 18%',640],['灵玉','回蓝 +9 · 生命 +150',450]
];
const costs=[35,40,35,85,0,0,0,0],cooldowns=[3.8,10,6,28,3,42,45,27];
const keysFor='qwerbfg4';
const heights={hero:42,soldier:21,caster:20,cannon:24,tower:65,core:76,drake:49,golem:44};
function unitHeight(a){return heights[a.type]}
const arcHalf=Math.PI/3,arrowAngles=[-.16,0,.16];
const qRange=[84,190,175],wRange=[115,150,145],rRange=[120,175,170],rRadius=[64,82,77];
const orbRadius=44;
let mode='lobby',choice=0,audio,muted=false,units,player,bases,gold,kills,deaths,cs,assists,scores,clock,wave,waveIndex,fx,shots,cd,keys,dest,lock,stick,aim,bannerUntil,recall,inventory,wards,zones,shake=0,attackMove,preview,visibilityAt;
function spawn(team,type,pos,hp,atk,range,rate,lane=1,id=0,offset=0){
 const hero=type==='hero',building=type==='tower'||type==='core',monster=team===2;
 const r=hero?9:type==='core'?28:type==='tower'?15:monster?14:type==='cannon'?7:5;
 const u={team,type,r,hero,building,monster,hp,max:hp,atk,range,rate,lane,id,offset,wait:0,face:team===1?-1:1,
  lv:1,xp:0,stun:0,slow:0,buff:0,skill:3,flash:0,next:1,mp:300,seen:true,brush:-1,revealed:0,
  speed:hero?75:monster?46:52,def:1,power:1,steal:0,regen:6,lastHit:-10,helped:-10,leash:0,
  vision:hero?188:building?160:monster?0:101,route:team===1?[...paths[lane]].reverse():paths[lane]};
 if(building){Object.assign(u,pos);buildings.push(u)}
 else place(u,pos);
 units.push(u);return u;
}
function place(u,p){
 Object.assign(u,nearest(p,u.r,q=>units.every(b=>b===u||b.building||b.hp<=0||dist(b,q)>u.r+b.r+1)));
 u.path=null;u.wind=null;u.moving=false;
}
function reinforce(){
 wave=clock+14;waveIndex++;
 for(let t=0;t<2;t++)for(let l=0;l<3;l++){
  const road=paths[l],home=bases[t],goal=t?road.at(-2):road[1];
  const theta=Math.atan2(goal.y-home.y,goal.x-home.x);
  const breached=!buildings.some(b=>b.type==='tower'&&b.team!==t&&b.lane===l&&b.hp>0);
  for(let j=0;j<(waveIndex%3&&!breached?5:6);j++){
   const archer=j===3||j===4,cannon=j===5;
   const f=j<3?105: j<5?80:55, side=j<3?(j-1)*13:j<5?(j-3.5)*15:0;
   const pos=point(home.x+Math.cos(theta)*f-Math.sin(theta)*side,home.y+Math.sin(theta)*f+Math.cos(theta)*side);
   const hp=cannon?(breached?840:490):archer?132:210;
   spawn(t,cannon?'cannon':archer?'caster':'soldier',pos,hp+clock*.39,(cannon?breached?78:48:archer?22:19)+clock*.05,cannon?91:archer?70:15,cannon?1.45:1.12,l,0,side);
  }
 }
}
function start(){
 if(window.AudioContext){audio??=new AudioContext();audio.resume()}
 tone(196,.6,784,.1);
 mode='play';units=[];buildings=[];bases=[];fx=[];shots=[];zones=[];wards=[];inventory=[];scores=[0,0];
 kills=deaths=assists=cs=clock=waveIndex=recall=visibilityAt=0;gold=450;wave=.55;
 keys={};cd=cooldowns.map(()=>0);stick=point(0,0);dest=lock=aim=preview=null;shake=0;attackMove=false;
 for(let t=0;t<2;t++){
  const home=t?red:blue;
  bases.push(spawn(t,'core',home,3650,145,131,.98));
  towerSites[t].forEach(([x,y],i)=>{
   const tower=spawn(t,'tower',{x,y},i%2?1650:1850,123,138,1.04,Math.floor(i/2));
   tower.inner=i%2===0;
  });
 }
 for(let t=0;t<2;t++){
  const home=bases[t],sign=t?-1:1;
  [0,0,1,2,2].forEach((lane,i)=>{
   const mine=!t&&i===2,id=mine?choice:[0,2,1,0,1][i],a=heroes[id];
   const angle=[-1.86,-1.39,-.76,-.13,.33][i];
   const pos=point(home.x+sign*56*Math.cos(angle),home.y+sign*56*Math.sin(angle));
   const u=spawn(t,'hero',pos,a.hp+(mine?110:0),a.atk*(mine?1.1:.92),a.range,a.rate,lane,id,i%2?11:-11);
   if(mine){player=u;u.speed=86}
  });
 }
 campSites.forEach((p,i)=>{
  const m=spawn(2,i%2?'drake':'golem',p,i%2?1580:940,i%2?83:58,i%2?62:26,1.24);
  m.home=p;
 });
 setupHud();updateSight();render();
 banner('Q 瞄方向　·　W 锁敌　·　E 位移　·　R 选区域',4);
}
function protectedSite(u){
 if(!u.building)return false;
 const towers=buildings.filter(v=>v.team===u.team&&v.hp>0&&v.type==='tower');
 return u.type==='core'?[0,1,2].every(l=>towers.some(v=>v.lane===l)):u.inner&&towers.some(v=>v.lane===u.lane&&!v.inner);
}
function canSee(a,b){
 return dist(a,b)<=a.vision&&(!b.hero&&!b.monster||b.brush<0||a.brush===b.brush||b.revealed>clock||a.building||a.ward)
  &&straight(a,b,0,false);
}
function updateSight(){
 visibilityAt=clock+.10;
 const allies=units.filter(u=>u.team===0&&u.hp>0).concat(wards);
 for(const u of units)u.brush=u.building?-1:brushAt(u);
 for(const u of units)u.seen=!u.team||u.building||allies.some(a=>canSee(a,u));
}
function inRange(a,b){return dist(a,b)<=a.range+b.r}
function target(a,r,includeCamps=false){
 let best=null,rank=Infinity;
 for(const b of units){
  if(a.team===b.team||b.hp<=0||(b.monster&&!includeCamps&&!(a===player&&b.prey===a&&b.leash>clock))||a.monster&&(!b.hero||dist(b,a.home)>112))continue;
  const d=dist(a,b);if(d>r+b.r)continue;
  if(a===player&&!b.seen||b.building&&protectedSite(b))continue;
  if(b.brush>=0&&b.hero&&a.brush!==b.brush&&b.revealed<=clock&&!a.building&&a!==player)continue;
  const score=d-(a.building?(b===a.aggro&&a.angry>clock?800:b.hero?0:400):a===player&&b.hero?55:b.hp<=a.atk?22:0);
  if(score>=rank||!straight(a,b,0,false))continue;
  best=b;rank=score;
 }
 return best;
}
function effect(p,r,c,text='',life=.46,to=null){
 fx.push({x:p.x,y:p.y,r,c,text,life,total:life,to});
}
function levelUp(a){
 if(a.lv>=15)return;
 a.lv++;a.max+=83;a.atk+=7;if(a.hp>0)a.hp+=83;
 if(a===player){
  effect(a,53,'#ffe282');banner(a.lv===4?'终极技能已解锁　·　R':'等级提升　✦　Lv. '+a.lv);
  tone(650,.34,1300);
 }
}
function hit(src,u,n){
 if(u.hp<=0||mode!=='play')return;
 if(protectedSite(u)){if(src===player)banner('需要先拆除前方防御塔');return}
 if(u.building&&src.type==='cannon')n*=1.65;
 if(u.building&&!units.some(v=>!v.hero&&!v.building&&v.team===src.team&&v.hp>0&&dist(u,v)<158))n*=.25;
 if(u.buff>clock&&u.id!==1)n*=.45;
 n*=u.def;
 if(src===player){
  u.helped=clock;
  if(!u.building&&player.hp>0)player.hp=Math.min(player.max,player.hp+n*player.steal);
 }
 if(u.hero&&src.hero){
  for(const t of buildings)if(t.team===u.team&&t.hp>0&&inRange(t,src)){
   t.aggro=src;t.angry=clock+2.8;
  }
 }
 if(u===player){recall=0;shake=Math.max(shake,1.4);tone(110,.10,52)}
 if(u.monster){u.prey=src;u.leash=clock+5}
 u.hp-=n;u.flash=.12;u.lastHit=clock;
 if(src===player||u===player)effect(point(u.x+Math.random()*13-6,u.y-(u.hero?60:u.building?75:36)),0,u===player?'#ff8881':'#fff1ac',Math.round(n),.62);
 if(u.hp>0)return;
 u.wind=null;u.hp=0;
 if(u.seen)effect(u,42,colors[u.team]);
 if(u.type==='core'){
  mode='over';tone(u.team?396:220,1.3,u.team?1200:50,.14);
  dialog(u.team?'胜 利':'战 败',timeStr()+'　·　'+scores.join(' / ')+'<br>击杀 '+kills+'　阵亡 '+deaths+'　助攻 '+assists+'　补刀 '+cs,'再来一局',start);return;
 }
 if(u.monster){
  u.respawn=clock+43;
  if(src.hero&&src.hp>0){
   src.hp=Math.min(src.max,src.hp+260);src.mp=300;
   if(u.type==='drake')src.flame=clock+50;
   if(src===player)banner(u.type==='drake'?'焰龙祝福　·　50 秒内普攻增强 30%':'石灵祝福　·　生命与法力恢复');
  }
 }
 if(u.hero){
  u.flame=0;
  if(src.team!==2)scores[src.team]++;
  u.respawn=clock+7+u.lv*.7;
  if(u===player){deaths++;lock=dest=null;recall=0;preview=null}
  if(src===player){kills++;banner('击败了 '+heroes[u.id].name);tone(590,.45,1110)}
  else if(u.team&&clock-u.helped<6&&src.team===0)assists++;
 }
 if(u.building)banner((u.team?'敌方':'我方')+'防御塔已被摧毁');
 if(u.team&&src.team===0&&(src===player||!u.monster&&((player.hp>0&&dist(u,player)<190)||u.building||clock-u.helped<6))){
  const coin=u.building?160:u.hero?(src===player?210:85):u.monster?150:src===player?(u.type==='cannon'?66:34):0;
  gold+=coin;player.xp+=u.hero||u.building||u.monster?90:24;
  if(src===player&&!u.hero&&!u.building&&!u.monster)cs++;
  if(coin&&u.seen)effect(point(u.x,u.y-16),0,'#ffdb60','+'+coin+' 金',.9);
  if(player.xp>=player.lv*29+82&&player.lv<15){
   player.xp-=player.lv*29+82;levelUp(player);
  }
 }
}
function blast(a,p,r,damage,stun=0){
 const color=heroes[a.id].color;
 effect(p,r,color);effect(p,r*.8,'#fff','',.27);
 let count=0;
 for(const u of units)if(u.team!==a.team&&u.hp>0&&!u.building&&dist(u,p)<r+u.r&&straight(p,u,0,false)){
  hit(a,u,damage*a.power);count++;
  u.stun=Math.max(u.stun,clock+stun);u.slow=clock+1.25;
 }
 return count;
}
function movement(){return point((keys.d?1:0)-(keys.a?1:0)+stick.x,(keys.s?1:0)-(keys.w?1:0)+stick.y)}
// Hit-test the visible body down to the ground contact, including small minions.
function enemyAt(p,allowBuildings=false){
 let best=null,score=Infinity;
 for(const u of units){
  if(!u.team||!u.seen||u.hp<=0||(!allowBuildings&&u.building))continue;
  const h=unitHeight(u),dx=Math.abs(p.x-u.x),dy=p.y-u.y;
  const d=Math.hypot(dx,dy-clamp(dy,-h*.86,0));
  const rank=d+Math.abs(dy+h*.35)*.12;
  if(d<=u.r+5&&rank<score){best=u;score=rank}
 }
 return best;
}
function inSector(a,u,theta){
 const dx=u.x-a.x,dy=u.y-a.y,d=Math.hypot(dx,dy);
 return d<=qRange[0]+u.r&&dx*Math.cos(theta)+dy*Math.sin(theta)>=d*Math.cos(arcHalf)&&straight(a,u,0,false);
}
function castRange(i){
 return [qRange[choice],wRange[choice],80,rRange[choice],0,108,95,120][i];
}
function skillPlan(i,cursor){
 const a=player,v=movement(),dash=i===2||i===5;
 const range=castRange(i);
 let p=cursor,b=null;
 if(!p){
  if(dash&&(v.x||v.y))p=point(a.x+v.x*range,a.y+v.y*range);
  else{
   const candidates=units.filter(u=>u.team&&!u.building&&u.seen&&u.hp>0&&dist(a,u)<=range+u.r&&straight(a,u,0,false));
   b=candidates.includes(lock)?lock:candidates.sort((l,r)=>Number(r.hero)-Number(l.hero)||dist(a,l)-dist(a,r))[0];
   p=b||dest||point(a.x+a.face*range,a.y);
  }
 }else if(i===0||i===1){
  b=enemyAt(p);
  if(b)p=b;
 }
 const theta=Math.atan2(p.y-a.y,p.x-a.x),len=Math.min(dist(a,p),range);
 const end=point(a.x+Math.cos(theta)*len,a.y+Math.sin(theta)*len);
 let error='';
 if(i===1){
  if(!b)error='请指向一个敌方单位';
  else if(dist(a,b)>range+b.r)error='目标超出射程';
  else if(!straight(a,b,0,false))error='岩壁阻挡了目标';
 }else if(dash){
  const probe={x:a.x,y:a.y,r:a.r};
  slide(probe,end.x-a.x,end.y-a.y,false);
  end.x=probe.x;end.y=probe.y;
  if(dist(a,end)<2)error='前方有障碍';
 }else if(i===7&&!free(end.x,end.y,2))error='请在开阔处或草丛中放置';
 else if(i===3&&!free(end.x,end.y,0,false))error='落点在岩壁内';
 return {end,theta,range,b,error};
}
function cast(i,cursor=null){
 const a=player;
 if(mode!=='play'||a.hp<=0)return;
 if(a.stun>clock)return banner('眩晕中',.5);
 if(cd[i]>clock)return banner('冷却剩余 '+(cd[i]-clock).toFixed(1)+' 秒',.48);
 if(i===3&&a.lv<4)return banner('达到 4 级解锁终极技能',1.5);
 if(a.mp<costs[i])return banner('法力不足',1);
 const {end,b,theta,error}=skillPlan(i,cursor),dmg=a.atk,c=heroes[choice].color;
 if(error)return banner(error,.85);
 if(a.wind)a.wait=0;
 cd[i]=clock+cooldowns[i];a.mp-=costs[i];recall=0;a.wind=null;
 if(i<4||i===5){
  a.face=end.x<a.x?-1:1;
  a.castFace=a.face;a.castUntil=clock+.15;
 }
 tone([420,520,710,170,320,790,460,640][i],.32,i===3?960:160,.08);
 if(i<4){a.revealed=clock+1.5;a.swing=clock+.23}
 if(i===0){
  if(choice===0){
   let connected=false;
   for(const u of units)if(u.team&&u.hp>0&&!u.building&&inSector(a,u,theta)){
    hit(a,u,dmg*2.1*a.power);u.slow=clock+.9;connected=true;
   }
   if(connected)a.hp=Math.min(a.max,a.hp+100);
   fx.push({x:a.x,y:a.y,theta,life:.24,total:.24,c});
  }else for(const angle of choice===1?arrowAngles:[0]){
   const t=theta+angle;
   shots.push({a,x:a.x,y:a.y,dx:Math.cos(t),dy:Math.sin(t),left:qRange[choice],
    n:dmg*(choice===1?.83*a.power:2.35),color:c,orb:choice===2,width:choice===1?2:6});
  }
 }else if(i===1){
  shots.push({a,b,x:a.x,y:a.y,n:dmg*[1.25,1.35,1.55][choice]*a.power,color:c,guided:true});
  if(choice!==2)a.buff=clock+3;
  effect(b,18,c,'',.2);
 }else if(i===2||i===5){
  if(i===2&&choice===2)blast(a,a,52,dmg*1.5);
  effect(a,0,i===5?'#ffe080':c,'',.27,end);Object.assign(a,end);a.path=dest=lock=null;a.wait=0;spread();
  if(i===2&&!choice)blast(a,a,48,dmg*1.65);
 }else if(i===3){
  zones.push({a,p:end,r:rRadius[choice],n:dmg*(choice===1?1.08:4.55),at:clock+(choice===2?.6:.25),stun:choice===1?0:1.6,left:choice===1?5:1,ult:true});
 }else if(i===4){dest=lock=null;recall=clock+2.5}
 else if(i===6){
  for(const u of units)if(u.hero&&!u.team&&u.hp>0&&dist(u,a)<95){u.hp=Math.min(u.max,u.hp+245);effect(u,44,'#79ffa2')}
 }else wards.push({...end,brush:brushAt(end),ward:true,vision:138,until:clock+45});
}
function travel(a,p,step,manual=false){
 if(!manual){
  if(!a.path||dist(a.goal,p)>10||a.retry<=clock||(!a.path.length&&dist(a,p)>a.range&&dist(a.goal,p)>2)){
   a.goal=point(p.x,p.y);a.path=pathTo(a,p);a.retry=Infinity;a.check=clock+.42;a.mark=point(a.x,a.y);
  }
  while(a.path.length&&dist(a,a.path[0])<1.7)a.path.shift();
  if(!a.path.length)return true;
  if(clock>=a.check){
   if(dist(a,a.mark)<3||!straight(a,a.path[0],a.r))a.retry=clock;
   a.mark=point(a.x,a.y);a.check=clock+.42;
  }
  p=a.path[0];
 }else a.path=null;
 const d=dist(a,p);
 if(!d)return true;
 const k=Math.min(1,step/d),x=a.x,y=a.y;
 if(Math.abs(p.x-x)>.6)a.face=p.x>x?1:-1;
 slide(a,(p.x-x)*k,(p.y-y)*k);
 a.moving=x!==a.x||y!==a.y;
 return false;
}
function advance(a,step){
 const p=a.route[a.next];
 const q=point(p.x+a.offset,p.y+a.offset*.66);
 if(dist(a,q)<28&&a.next<a.route.length-1){a.next++;a.path=null}
 else if(travel(a,q,step)&&a.next<a.route.length-1)a.next++;
}
function spread(){
 const mobile=units.filter(a=>!a.building&&a.hp>0);
 for(let pass=0;pass<9;pass++){
  let worst=0;
  for(let i=0;i<mobile.length;i++){
  const a=mobile[i];
  for(let j=i+1;j<mobile.length;j++){
   const b=mobile[j],r=a.r+b.r,dx=a.x-b.x,dy=a.y-b.y;
   if(Math.abs(dx)>=r||Math.abs(dy)>=r)continue;
   const d=Math.hypot(dx,dy);if(d>=r-.01)continue;
   worst=Math.max(worst,r-d);
   const ratio=a.hero&&!b.hero?.21:b.hero&&!a.hero?.79:.5;
   const x=d?dx/d:1,y=d?dy/d:0;
   slide(a,x*(r-d)*ratio,y*(r-d)*ratio);
   const left=r-dist(a,b);
   slide(b,-x*left,-y*left);
   const rest=r-dist(a,b);
   if(rest>.01)slide(a,x*rest,y*rest);
   // At a wall the contact normal can be blocked on both sides.
   if(pass>=3&&dist(a,b)<r-.1){
    for(const sign of [-1,1]){
     const px=a.x+(x-sign*y)*rest,py=a.y+(y+sign*x)*rest;
     if(free(px,py,a.r)){slide(a,px-a.x,py-a.y);break}
    }
   }
  }
 }
  if(worst<.06)break;
 }
}
function control(a,step){
 const v=movement();
 if(v.x||v.y){
  dest=lock=null;attackMove=false;recall=0;
  travel(a,point(a.x+v.x*100,a.y+v.y*100),step,true);
 }
 if(recall){
  if(clock>=recall){place(a,point(74,1146));recall=0;effect(a,43,'#73edff')}
  return null;
 }
 if(lock){
  if(lock.hp<=0||!lock.seen){lock=dest=null;a.path=null}
  else if(inRange(a,lock)&&straight(a,lock,0,false))return lock;
  else{travel(a,lock,step);return null}
 }
 const b=target(a,a.range);
 if(dest){
  if(attackMove&&b)return b;
  if(travel(a,dest,step))dest=null;
 }
 return a.moving?null:b;
}
function bot(a,step){
 const home=bases[a.team];
 if(a.hero){
  if(a.hp<a.max*.19)a.retreat=true;
  if(a.retreat){
   if(a.hp>a.max*.81){a.retreat=false;a.next=1;a.path=null}
   else if(dist(a,home)>65)travel(a,home,step);
   return null;
  }
  const danger=buildings.find(t=>t.team!==a.team&&t.hp>0&&dist(a,t)<t.range+24);
  if(danger&&!units.some(u=>u.team===a.team&&!u.building&&!u.hero&&u.hp>0&&dist(u,danger)<danger.range)){
   if(dist(a,danger)<danger.range+14)travel(a,a.route[Math.max(a.next-2,0)],step);
   return target(a,a.range);
  }
 }
 let b;
 if(a.monster){
  if(a.prey?.hp>0&&clock<a.leash&&dist(a.prey,a.home)<115&&straight(a,a.prey,0,false))b=a.prey;
  else{
   if(dist(a,a.home)>3)travel(a,a.home,step);
   if(clock>a.leash)a.hp=Math.min(a.max,a.hp+step*4);
   return null;
  }
 }else b=target(a,a.building?a.range:Math.max(a.range,a.hero?127:62));
 if(b&&inRange(a,b))return b;
 if(!a.building){
  if(b)travel(a,b,step);
  else advance(a,step);
 }
 return null;
}
function attack(a,b){
 a.face=b.x>=a.x?1:-1;
 a.wait=a.rate*(a.buff>clock&&a.id===1?.48:1);
 a.swing=clock+.26;a.revealed=clock+1.6;
 a.wind={b,at:clock+(a.building?.22:a.hero?.12:.17)};
}
function launch(a){
 const b=a.wind.b;a.wind=null;
 if(b.hp<=0||!straight(a,b,0,false)||dist(a,b)>a.range+b.r+14)return;
 if(a.hero&&a!==player&&a.skill<clock&&!b.building){
  a.skill=clock+6.4;
  if(a.id===0)blast(a,a,55,a.atk*1.4);
  else if(a.id===1)a.buff=clock+2.2;
  else zones.push({a,p:point(b.x,b.y),r:42,n:a.atk*1.68,at:clock+.55,left:1,stun:.45});
 }
 const color=a.hero?heroes[a.id].color:colors[a.team],n=a.atk*(a.flame>clock?1.3:1);
 if(a.range<44){
  if(a.seen||b.seen)effect(point(a.x,a.y-12),0,color,'',.17,point(b.x,b.y-9));
  hit(a,b,n);
 }else shots.push({a,b,x:a.x,y:a.y,n,color});
 if(a===player)tone(300,.11,80);
}
// The aim guide and the moving projectile use the same collision sweep.
// Hidden units can intercept the shot without giving away their position.
function traceShot(p,dx,dy,length,width,previewOnly){
 for(let t=0;t<length;){
  const step=Math.min(length-t,2),x=p.x+dx*step,y=p.y+dy*step;
  if(!free(x,y,0,false))return {wall:true};
  p.x=x;p.y=y;t+=step;
  for(const u of units){
   if(!u.team||u.hp<=0||(previewOnly&&!u.seen))continue;
   if((u.x-x)**2+(u.y-y)**2<=(u.r+width)**2)return {unit:u};
  }
 }
 return null;
}
function projectiles(dt){
 for(const s of shots){
  if(!s.b){
   const step=Math.min(s.left,dt*(s.orb?390:525));
   const contact=traceShot(s,s.dx,s.dy,step,s.width,false);
   s.left-=step;
   if(contact||s.left<.01){
    s.done=true;
    if(s.orb)blast(s.a,s,orbRadius,s.n);
    else if(contact?.unit&&!contact.unit.building)hit(s.a,contact.unit,s.n);
    if(contact)effect(s,10,s.color,'',.15);
   }
   continue;
  }
  if(s.b.hp<=0){s.done=true;continue}
  const d=dist(s,s.b),k=Math.min(1,dt*(s.guided?535:350)/(d||1));
  const next=point(s.x+(s.b.x-s.x)*k,s.y+(s.b.y-s.y)*k);
  if(!straight(s,next,0,false)){s.done=true;continue}
  s.x=next.x;s.y=next.y;
  if(k===1){
   s.done=true;hit(s.a,s.b,s.n);
   if(s.guided){
    effect(s.b,25,s.color,'',.27);
    if(s.a.id===0)s.b.slow=clock+1.65;
    if(s.a.id===2){
     s.b.stun=Math.max(s.b.stun,clock+.65);
     if(s.a.hp>0)s.a.hp=Math.min(s.a.max,s.a.hp+160);
    }
    tone(750,.12,285);
   }
  }
 }
 shots=shots.filter(s=>!s.done);
 for(const z of zones)if(z.at<=clock){
  blast(z.a,z.p,z.r,z.n,z.stun);
  if(z.ult){
   shake=choice===1?1.5:4.5;
   for(let i=0;i<13;i++){
    const x=z.p.x+Math.cos(i*2.4)*i*6,y=z.p.y+Math.sin(i*2.4)*i*6;
    effect(point(x+34,y-124),0,heroes[z.a.id].color,'',.24+i*.021,point(x,y));
   }
  }
  z.left--;z.at+=.34;
 }
 zones=zones.filter(z=>z.left>0);
}
function tick(dt){
 clock+=dt;gold+=dt*2.7;
 if(clock>=wave)reinforce();
 units=units.filter(a=>a.hp>0||a.hero||a.monster);
 wards=wards.filter(u=>u.until>clock);
 if(clock>=visibilityAt)updateSight();
 for(const a of units){
  if(mode!=='play')break;
  if(a.hp<=0){
   if(a.respawn<=clock){
    a.hp=a.max;a.next=1;a.mp=300;a.retreat=false;a.prey=null;
    place(a,a.home||(a.team?point(1181,70):point(74,1146)));
    if(a===player){dest=lock=null;banner('已复活')}
   }
   continue;
  }
  a.moving=false;a.flash-=dt;a.wait-=dt;
  if(a.stun>clock){a.wind=null;continue}
  if(a.hero){
   const safe=dist(a,bases[a.team])<=92;
   a.hp=Math.min(a.max,a.hp+(safe?260:clock-a.lastHit>6?7:2)*dt);
   a.mp=Math.min(300,a.mp+(safe?130:a.regen)*dt);
   if(a!==player&&clock>a.lv*24)levelUp(a);
  }
  if(a.wind){
   if(a===player&&(movement().x||movement().y||dest&&!attackMove&&!lock)){a.wind=null;a.wait=0}
   else{if(a.wind.at<=clock)launch(a);continue}
  }
  const step=a.speed*dt*(a.slow>clock?.65:1)*(a.buff>clock?1.36:1);
  const b=a===player?control(a,step):bot(a,step);
  if(b&&a.wait<=0)attack(a,b);
 }
 spread();projectiles(dt);
 fx=fx.filter(f=>(f.life-=dt)>0);shake*=.86;
}
