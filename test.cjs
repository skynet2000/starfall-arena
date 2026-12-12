// Run the shipped simulation without a browser or a renderer.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = ['terrain.js','game.js'].map(file => fs.readFileSync(__dirname+'/'+file, 'utf8')).join('\n');
const noop = () => {};
const arena = vm.createContext({
  assert, window:{}, document:{getElementById:()=>({getContext:noop})},
  tone:noop, banner:noop, dialog:noop, setupHud:noop, render:noop, timeStr:noop
});
vm.runInContext(source,arena);
function check(name,body){
  test(name,()=>vm.runInContext('{ choice=0; start(); '+body+' }',arena));
}
check('walking, dashing and blinking stop at the west cliff',`
 for (const id of [0,1,2]){
  choice=id; start();
  for(const skill of [2,5,-1]){
   Object.assign(player,{x:70,y:660}); keys.d=true;
   if(skill>=0)cast(skill,true);
   else for(let j=0;j<120;j++)control(player,2);
   assert(player.x>80 && player.x<110);
   assert(free(player.x,player.y,player.r));
  }
 }
`);
check('a movement order detours around a cliff and reaches its destination',`
 const a={x:70,y:660,r:9},p=point(275,672);
 assert(!straight(a,p,a.r));
 assert(pathTo(a,p).length>1);
 for(let j=0;j<400;j++){
  if(travel(a,p,2))break;
  assert(free(a.x,a.y,a.r));
 }
 assert(dist(a,p)<2);
`);
check('tower footprints block both teams until the tower falls',`
 for(const t of buildings){
  assert(!free(t.x,t.y,5));
  if(t.type==='core')continue;
  const a={x:t.x,y:t.y+38,r:9};
  if(!free(a.x,a.y,a.r)){a.x+=38;a.y-=38}
  assert(free(a.x,a.y,a.r));
  slide(a,t.x-a.x,t.y-a.y);
  assert(dist(a,t)>=t.r+a.r);
  t.hp=0;
  assert(free(t.x,t.y,9));
 }
`);
check('both bases have routes to every camp, ford and lane',`
 for(const base of bases){
  const start=nearest(base,9);
  const a={...start,r:9};
  for(const p of [...campSites,...paths.flat(),...grass.map(([x,y])=>point(x,y))]){
   let last=a;
   const path=pathTo(a,p);
   for(const q of path){assert(straight(last,q,9));last=q}
   assert(dist(last,p)<42);
  }
 }
`);
check('cover conceals an enemy until revealed and cliffs block vision',`
 const a={x:270,y:700,vision:188,brush:-1},b={x:284,y:623,hero:true,brush:brushAt(point(284,623)),revealed:0};
 assert(!canSee(a,b));
 b.revealed=1;assert(canSee(a,b));
 assert(!straight(point(70,660),point(270,660),0,false));
`);
check('tower aggro, lane protection and victory require legal objectives',`
 const t=buildings.find(u=>u.team===1&&u.type==='tower'&&!u.inner&&u.lane===1);
 const enemy=units.find(u=>u.hero&&u.team===1);
 const inner=buildings.find(u=>u.team===1&&u.inner&&u.lane===1);
 Object.assign(player,{x:t.x-40,y:t.y+40});
 hit(player,enemy,1);assert.equal(t.aggro,player);
 hit(player,inner,99999);hit(player,bases[1],99999);
 assert(inner.hp>0&&bases[1].hp>0);
 hit(player,t,99999);hit(player,inner,99999);
 assert(!protectedSite(bases[1]));
 hit(player,bases[1],99999);assert.equal(mode,'over');
`);
check('waves and bots stay outside solid terrain while advancing',`
 let center=false;
 for(let j=0;j<1200;j++){
  tick(1/30);
  for(const a of units)if(!a.building&&a.hp>0){
   assert(free(a.x,a.y,a.r));
   if(a.type==='soldier'&&dist(a,point(626,605))<70)center=true;
  }
 }
 assert(center);
`);
check('moving units separate and a shot cannot pass through a cliff',`
 const enemy=units.find(u=>u.hero&&u.team===1);
 Object.assign(player,{x:70,y:660});Object.assign(enemy,{x:71,y:660});
 spread();assert(dist(player,enemy)>=player.r+enemy.r-.1);
 Object.assign(enemy,{x:274,y:660});
 shots.push({a:player,b:enemy,x:player.x,y:player.y,n:100});
 projectiles(1);
 assert.equal(shots.length,0);assert.equal(enemy.hp,enemy.max);
`);
