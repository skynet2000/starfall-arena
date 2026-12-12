'use strict';
// World coordinates follow the source painting. Trace the foot of each cliff,
// leaving the overhanging treetops and the shallow river traversable.
const size=1254, point=(x,y)=>({x,y});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
const border=[
  33,1018, 33,231, 50,161, 93,102, 151,65, 221,48, 1042,49,
  1098,19, 1179,17, 1226,53, 1237,117, 1218,178, 1219,976, 1201,1041,
  1168,1096, 1115,1143, 1040,1179, 187,1189, 148,1203, 76,1206, 26,1171, 12,1120, 16,1060
];
const rocks=[
 // North ridge
 [185,158,218,136,307,119,356,136,403,188,446,218,396,241,359,267,294,240,244,206,239,182],
 [409,158,451,119,518,116,551,151,531,183,484,193,443,182],
 [530,227,578,188,604,136,663,118,765,122,844,164,821,205,849,256,827,296,782,308,737,289,725,251,669,217,623,205,578,234],
 [869,195,912,140,962,123,1036,123,934,216,897,228,866,213],
 [831,143,852,124,886,132,873,151],
 [412,319,456,262,513,241,555,278,606,301,651,353,620,400,585,407,521,376,455,354],
 [663,399,682,365,712,363,732,390,694,421,677,422],
 [541,485,570,450,621,435,668,449,606,510,580,501],
 [353,359,369,331,398,330,415,365,380,371],
 // West ridge
 [114,280,134,212,167,207,191,238,218,292,170,331,122,325],
 [110,435,128,367,191,349,236,306,285,326,319,400,285,424,232,463,213,496,156,501,118,478],
 [250,550,289,472,353,442,399,424,451,451,467,512,482,546,423,578,380,590,304,575],
 [116,620,117,530,148,520,184,539,227,586,248,648,206,689,131,727,109,703],
 [393,627,437,604,479,569,514,601,468,646,432,655],
 [299,746,340,695,365,659,399,681,394,709,349,742,313,760],
 [221,771,238,748,265,754,282,779,260,788],
 [112,947,110,752,154,750,207,785,270,833,197,912,128,972],
 // East ridge
 [957,364,1029,298,1095,229,1128,254,1132,360,1091,358,1042,381,1004,372],
 [777,516,834,462,916,395,952,380,985,441,981,469,948,490,889,504,819,538,790,532],
 [1011,491,1058,436,1061,401,1112,371,1133,405,1135,562,1117,588,1076,587,1050,549,1025,530],
 [695,628,723,576,763,555,823,580,857,616,908,645,962,663,986,702,952,733,866,753,809,729,773,714,774,686,729,654],
 [1015,730,1064,648,1111,622,1135,638,1135,803,1085,778,1039,760],
 [986,849,1019,808,1065,803,1124,834,1133,943,1095,923,1015,894],
 // South ridge
 [522,766,578,699,610,686,681,739,727,800,746,840,684,879,624,860,590,825,545,812],
 [510,851,533,836,565,849,555,870,511,870],
 [319,973,359,919,433,850,469,833,492,866,519,928,554,961,538,1013,476,1025,414,1005,353,995],
 [199,1080,278,1008,303,997,350,1024,411,1038,435,1064,377,1096,228,1105],
 [493,1092,577,1057,651,1024,746,1027,814,1060,843,1095,583,1102],
 [718,929,753,886,805,867,884,828,924,835,924,906,980,944,1024,994,1086,1039,1047,1083,981,1096,868,1057,834,1016,781,980,748,956]
];
const grass=[
 [103,599,15,35],[230,112,40,12],[731,101,40,13],[1149,660,14,32],
 [301,1118,44,12],[997,1114,44,12],[521,470,31,15],[732,758,33,15],
 [513,720,21,11],[735,530,21,11],[326,282,34,13],[965,897,25,13],
 [284,623,31,15],[957,601,33,16]
];
function brushAt(p){
 return grass.findIndex(([x,y,w,h])=>((p.x-x)/w)**2+((p.y-y)/h)**2<1);
}
// Signed membership comes from polygon scanlines. A two-pass distance field
// makes footprint tests independent of how many polygons are on the map.
const field=new Float32Array(size*size);
function fillPolygon(poly,value){
 const xs=[];
 for(let y=0;y<size;y++){
  xs.length=0;
  for(let i=0,j=poly.length-2;i<poly.length;j=i,i+=2){
   const ya=poly[i+1],yb=poly[j+1];
   if((ya>y)!==(yb>y))xs.push(poly[i]+(y-ya)*(poly[j]-poly[i])/(yb-ya));
  }
  xs.sort((a,b)=>a-b);
  for(let i=0;i<xs.length;i+=2)field.fill(value,y*size+Math.ceil(xs[i]),y*size+Math.ceil(xs[i+1]));
 }
}
fillPolygon(border,1000);
for(const r of rocks)fillPolygon(r,0);
for(const d of [1,-1]){
 const end=d>0?field.length-size:size-1;
 for(let i=d>0?size:field.length-size-1;i!==end;i+=d){
  if(!field[i])continue;
  field[i]=Math.min(field[i],field[i-d]+1,field[i-d*size]+1,
   field[i-d*(size-1)]+1.414,field[i-d*(size+1)]+1.414);
 }
}
let buildings=[];
function free(x,y,r,solid=true){
 if(x<0||x>=size-1||y<0||y>=size-1||field[Math.round(y)*size+Math.round(x)]<r*1.08+1)return false;
 if(solid)for(const u of buildings){
  if(u.hp>0&&(x-u.x)**2+(y-u.y)**2<(r+u.r)**2)return false;
 }
 return true;
}
function straight(a,b,r=0,solid=true){
 const steps=Math.ceil(dist(a,b)/2);
 for(let i=1;i<=steps;i++){
  if(!free(a.x+(b.x-a.x)*i/steps,a.y+(b.y-a.y)*i/steps,r,solid))return false;
 }
 return true;
}
function nearest(p,r,accept=()=>true){
 if(free(p.x,p.y,r)&&accept(p))return point(p.x,p.y);
 for(let d=2;d<size;d+=2){
  for(let t=0;t<6.284;t+=3/d){
   const q=point(p.x+d*Math.cos(t),p.y+d*Math.sin(t));
   if(free(q.x,q.y,r)&&accept(q))return q;
  }
 }
}
// Sweep all displacements, including dash and knockback, in small steps.
function slide(u,dx,dy,glide=true){
 const steps=Math.ceil(Math.hypot(dx,dy)/1.6);
 if(!steps)return;
 dx/=steps;dy/=steps;
 for(let i=0;i<steps;i++){
  if(free(u.x+dx,u.y+dy,u.r)){u.x+=dx;u.y+=dy;continue}
  if(!glide)break;
  if(dx&&free(u.x+dx,u.y,u.r))u.x+=dx;
  else if(dy&&free(u.x,u.y+dy,u.r))u.y+=dy;
  else break;
 }
}
// Eight-way A*; the same clearance checks are used for edges and smoothing.
const grid=5, cols=Math.ceil(size/grid), count=cols*cols;
const cost=new Float32Array(count), prev=new Int32Array(count);
const nodePos=i=>point((i%cols)*grid,Math.floor(i/cols)*grid);
function pathTo(a,goal){
 const r=a.r,b=nearest(goal,r);
 if(straight(a,b,r))return [b];
 cost.fill(Infinity);
 const heap=[];
 function push(id,g,parent){
  if(g>=cost[id]-.001)return;
  cost[id]=g;prev[id]=parent;
  const f=g+dist(nodePos(id),b);
  let k=heap.length;
  while(k&&heap[(k-1)>>1].f>f){heap[k]=heap[(k-1)>>1];k=(k-1)>>1}
  heap[k]={id,f,g};
 }
 function pop(){
  const first=heap[0],last=heap.pop();
  if(heap.length){
   let i=0;
   while(2*i+1<heap.length){
    let j=2*i+1;
    if(j+1<heap.length&&heap[j+1].f<heap[j].f)j++;
    if(heap[j].f>=last.f)break;
    heap[i]=heap[j];i=j;
   }
   heap[i]=last;
  }
  return first;
 }
 const start=Math.round(a.y/grid)*cols+Math.round(a.x/grid);
 for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++){
  const id=start+y*cols+x,p=nodePos(id);
  if(free(p.x,p.y,r)&&straight(a,p,r))push(id,dist(a,p),-1);
 }
 let best=-1,remain=Infinity,arrived=false;
 while(heap.length){
  const {id,g}=pop();
  if(cost[id]<g-.001)continue;
  const p=nodePos(id),d=dist(p,b);
  if(d<remain){best=id;remain=d}
  if(d<10&&straight(p,b,r)){best=id;arrived=true;break}
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   if(!i&&!j)continue;
   const n=id+i+j*cols,ng=g+(i&&j?Math.SQRT2:1)*grid;
   if(ng>=cost[n]-.001)continue;
   const q=nodePos(n);
   if(free(q.x,q.y,r)&&straight(p,q,r))push(n,ng,id);
  }
 }
 const chain=arrived?[b]:[];
 for(let i=best;i>=0;i=prev[i])chain.push(nodePos(i));
 const route=[];
 let anchor=a;
 for(let i=chain.length-1;i>=0;i--){
  if(i&&straight(anchor,chain[i-1],r))continue;
  anchor=chain[i];route.push(anchor);
 }
 return route;
}
