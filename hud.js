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
const instructions='右键寻路或追击，WASD 和摇杆可手动移动<br>Q 瞄方向，W 指向敌人，E 位移，R 指定区域<br>按住预瞄，松键或左键施放，右键或 Esc 取消<br>T 切换按下即放，触屏拖动瞄准，拖回原位取消<br>F 闪跃　G 治疗　4 守卫　B 回城　P 商店<br>先破外塔再拆内塔，打通一路就能攻击水晶';
function dialog(title,info,action,fn,back=true){
 $('modal').hidden=false;$('title').textContent=title;$('info').innerHTML=info;
 $('go').textContent=action;$('go').onclick=()=>{$('modal').hidden=true;fn()};$('back').hidden=!back;
}
$('guide').onclick=()=>dialog('操作指南',instructions,'知道了',()=>{},false);
$('back').onclick=()=>{
 mode='lobby';$('start').textContent='进入战场　⟫';$('lobby').hidden=false;$('modal').hidden=$('hud').hidden=$('pause').hidden=true;
};
function pause(){
 if(mode==='paused')return $('go').click();
 if(mode!=='play')return;
 mode='paused';keys={};cancelAim();stick=point(0,0);$('stick').firstChild.style.transform='';
 dialog('已暂停',instructions,'继续战斗',()=>mode='play');
}
$('pause').onclick=pause;
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')pause()});
function banner(str,time=2.4){$('notice').textContent=str;bannerUntil=clock+time}
const extra=['回城','闪跃','治疗','守卫'];
const tips=['引导 2.5 秒回城，移动或受伤打断','瞬间位移，岩壁会阻挡闪跃','回复自己和附近队友 245 生命','放置一枚侦察守卫，持续 45 秒'];
let quick=false,dragCast=null,clickCast=false;
const aimed=[0,1,2,3,5,7];
function cancelAim(){
 preview=null;dragCast=null;clickCast=false;
}
function aimPosition(i){
 if(dragCast){
  const {dx,dy,dragged}=dragCast;
  if(!dragged)return null;
  const range=castRange(i);
  const scale=range/Math.max(62,Math.hypot(dx,dy));
  const p=point(player.x+dx*scale,player.y+dy*scale);
  if(i!==1)return p;
  // A finger selects by direction first, then by distance along the drag.
  let best=p,score=Infinity;
  for(const u of units){
   if(!u.team||!u.seen||u.building||u.hp<=0||dist(player,u)>range+u.r)continue;
   const cos=((u.x-player.x)*dx+(u.y-player.y)*dy)/(dist(player,u)*Math.hypot(dx,dy));
   const rank=(1-cos)*400+dist(u,p);
   if(cos>.92&&rank<score){best=u;score=rank}
  }
  return best;
 }
 return aim?point(aim.x/zoom+camX,aim.y/zoom+camY):null;
}
function confirmAim(){
 const i=preview;
 if(i!==null&&!dragCast?.cancelled)cast(i,aimPosition(i));
 cancelAim();
}
function toggleCast(){
 cancelAim();quick=!quick;
 $('casting').textContent=quick?'按下即放 · T':'松键施法 · T';
 banner(quick?'按键立即施放，按住 Shift 可预瞄':'按住预瞄，松开施放',1.6);
}
$('casting').onclick=toggleCast;
function bindSkill(b,i){
 b.oncontextmenu=e=>e.preventDefault();
 b.onpointerdown=e=>{
  e.preventDefault();
  if(e.button===2||clickCast&&preview===i){cancelAim();return}
  if(mode!=='play'||player.hp<=0)return;
  cancelAim();
  if(!aimed.includes(i)){cast(i);return}
  preview=i;
  if(e.pointerType==='mouse'){
   clickCast=true;aim=null;
  }else{
   b.setPointerCapture(e.pointerId);
   dragCast={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0,dragged:false};
  }
 };
 b.onpointermove=e=>{
  if(dragCast?.id!==e.pointerId)return;
  const g=dragCast;
  g.dx=e.clientX-g.x;g.dy=e.clientY-g.y;
  const len=Math.hypot(g.dx,g.dy);
  if(len>=12)g.dragged=true;
  g.cancelled=g.dragged&&len<10;
 };
 b.onpointerup=e=>{
  if(dragCast?.id!==e.pointerId)return;
  b.onpointermove(e);confirmAim();
 };
 b.onpointercancel=b.onlostpointercapture=e=>{if(dragCast?.id===e.pointerId)cancelAim()};
}
function icon(el,i,n){
 el.style.backgroundPosition=(i%n)*100/(n-1)+'% '+Math.floor(i/n)*100/(n-1)+'%';
}
function setupHud(){
 cancelAim();
 $('lobby').hidden=$('modal').hidden=$('store').hidden=true;$('hud').hidden=$('pause').hidden=false;
 $('portrait').style.backgroundImage='url('+heroes[choice].pic+'.jpg)';
 $('bar').replaceChildren();$('tip').textContent='';$('bag').replaceChildren();
 for(let j=0;j<6;j++)$('bag').append(document.createElement('i'));
 [...heroes[choice].skills,...extra].forEach((s,i)=>{
  const b=document.createElement('button');
  icon(b,i<4?choice*4+i:i+8,4);
  b.setAttribute('aria-label',s);
  b.innerHTML='<b>'+keysFor[i].toUpperCase()+'</b><span>'+s+'</span><em hidden></em>';
  bindSkill(b,i);
  b.onmouseenter=()=>$('tip').textContent=s+'　'+(i<4?desc[choice][i]:tips[i-4])+'　'+cooldowns[i]+' 秒'+(costs[i]?'　'+costs[i]+' 法力':'');
  b.onmouseleave=()=>$('tip').textContent='';$('bar').append(b);
 });
}
function inShop(){return player.hp<=0||dist(player,blue)<94}
function buy(i){
 const a=player;
 if(!inShop())return banner('请先按 B 回城购买装备');
 if(inventory.includes(i)||inventory.length>=6||gear[i][2]>gold)return;
 if(i===0)a.atk+=18;
 if(i===1||i===7){const amount=i===1?260:150;a.max+=amount;if(a.hp>0)a.hp+=amount}
 if(i===2)a.speed+=15;
 if(i===3)a.rate/=1.3;
 if(i===4)a.power=1.35;
 if(i===5)a.def=.82;
 if(i===6)a.steal=.18;
 if(i===7)a.regen+=9;
 const slot=$('bag').children[inventory.length];
 slot.className='equipped';icon(slot,i,3);slot.title=gear[i][0]+' · '+gear[i][1];
 gold-=gear[i][2];inventory.push(i);tone(870);banner('已装备　'+gear[i][0]);
 updateShop();
}
gear.forEach(([name,stat,price],i)=>{
 const b=document.createElement('button');
 b.innerHTML='<i class="equipped"></i><span>'+name+'<small>'+stat+'</small></span><strong>'+price+'</strong>';
 icon(b.firstChild,i,3);b.onclick=()=>buy(i);$('items').append(b);
});
function updateShop(){
 $('shopInfo').textContent=!inShop()?'仅可在基地或阵亡时购买　·　B 回城':inventory.length>=6?'装备栏已满':'剩余金币　'+Math.floor(gold)+'　·　每件限购一件';
 [...$('items').children].forEach((btn,i)=>{
  btn.disabled=inventory.includes(i)||gold<gear[i][2]||inventory.length>=6;
  btn.lastChild.textContent=inventory.includes(i)?'已购':gear[i][2];
 });
}
$('shop').onclick=()=>{$('store').hidden=!$('store').hidden;updateShop()};
$('close').onclick=()=>$('store').hidden=true;
function timeStr(){return [Math.floor(clock/60),Math.floor(clock%60)].map(v=>String(v).padStart(2,'0')).join(':')}
function put(id,value){if($(id).textContent!==value)$(id).textContent=value}
function updateHud(){
 const a=player;
 const msg=a.hp<=0?'阵亡　'+Math.ceil(a.respawn-clock)+' 秒后复活':recall?'回城中　'+(recall-clock).toFixed(1):clock>bannerUntil?a.brush>=0&&a.revealed<=clock?'草丛隐蔽':'':null;
 if(msg!==null)put('notice',msg);
 const score='<b style="color:#56e1ff">'+scores[0]+'</b>　 ⚔　<b style="color:#ff7474">'+scores[1]+'</b>　 '+timeStr();
 if($('score').dataset.v!==score){$('score').innerHTML=score;$('score').dataset.v=score}
 put('stats','击杀 '+kills+'　阵亡 '+deaths+'　助攻 '+assists+'　补刀 '+cs);
 put('shop','◇ '+Math.floor(gold)+' 商店');
 put('level',String(a.lv));put('hp',Math.ceil(a.hp)+' / '+a.max);put('mana',Math.floor(a.mp)+' / 300');
 $('life').style.width=(a.hp/a.max*100)+'%';$('energy').style.width=(a.mp/3)+'%';
 if(!$('store').hidden)updateShop();
 cd.forEach((t,i)=>{
  const btn=$('bar').children[i],e=btn.lastChild;
  const text=i===3&&a.lv<4?'4 级':t>clock?(t-clock<1?(t-clock).toFixed(1):Math.ceil(t-clock)):'';
  e.hidden=!text;if(text)e.textContent=text;
  btn.classList.toggle('low',a.mp<costs[i]);
  btn.classList.toggle('aiming',preview===i);
 });
}
function gameKey(e){
 return /^(Key[A-Z]|Digit[0-9])$/.test(e.code)?e.code.slice(-1).toLowerCase():e.key.toLowerCase();
}
onkeydown=e=>{
 const k=gameKey(e);
 if(k==='escape'&&!e.repeat){
  if(!$('store').hidden){$('store').hidden=true;return}
  if(preview!==null){cancelAim();return}
  return pause();
 }
 if(mode!=='play'||e.repeat||e.metaKey||e.ctrlKey||e.altKey)return;
 keys[k]=true;
 const i=keysFor.indexOf(k);
 if(i>=0&&player.hp>0){
  // Finish the first cast when the next key goes down before its key-up.
  if(preview!==null&&!clickCast&&!dragCast)confirmAim();
  else cancelAim();
  if(!aimed.includes(i))cast(i);
  else if(quick&&!e.shiftKey)cast(i,aimPosition(i));
  else preview=i;
 }
 if(k==='t')toggleCast();
 if(k==='p'){cancelAim();$('shop').click()}
 if(k===' ')e.preventDefault();
};
onkeyup=e=>{
 const k=gameKey(e);
 if(keys)keys[k]=false;
 if(mode==='play'&&!clickCast&&!dragCast&&preview===keysFor.indexOf(k))confirmAim();
};
onblur=()=>{keys={};cancelAim()};
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointermove=e=>{if(e.pointerType==='mouse')aim=point(e.clientX,e.clientY)};
canvas.onpointerdown=e=>{
 if(mode!=='play'||player.hp<=0)return;
 if(preview!==null){
  if(e.button===0&&!dragCast){aim=point(e.clientX,e.clientY);confirmAim()}
  else cancelAim();
  return;
 }
 const x=e.clientX,y=e.clientY;recall=0;lock=null;player.path=null;player.wind=null;$('store').hidden=true;
 attackMove=e.shiftKey;
 if(x>w-mini-13&&x<w-13&&y>mapTop()&&y<mapTop()+mini){
  dest=point((x-w+mini+13)*size/mini,(y-mapTop())*size/mini);
 }else{
  dest=point(camX+x/zoom,camY+y/zoom);
  lock=enemyAt(dest,true);
 }
 if(!lock)dest=nearest(dest,player.r);
 effect(dest,18,lock?'#ff6655':'#96ffcd','',.38);
};
const pad=$('stick');
function drag(e){
 const r=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,d=Math.max(36,Math.hypot(x,y));
 stick=point(x/d,y/d);pad.firstChild.style.transform='translate('+36*stick.x+'px,'+36*stick.y+'px)';
}
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);drag(e)};
pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))drag(e)};
pad.onlostpointercapture=()=>{stick=point(0,0);pad.firstChild.style.transform=''};
