/* LiftLog transformation report: builds a PDF on this phone from your weigh-ins and progress photos.
   Loaded only when you tap "Download report". Nothing is uploaded: pages are drawn on a canvas,
   turned into JPEG images and wrapped into a PDF file in memory. */
(function(){
if(window.LLReport)return;
const PWd=816,PHt=1056,PXW=1275,PXH=1650,SC=PXW/PWd,M=56,CW=PWd-2*M;
const tt=s=>trx(s);
const RTL=()=>document.documentElement.dir==="rtl";
const num=(v,d=1)=>(Math.round(v*Math.pow(10,d))/Math.pow(10,d)).toFixed(d);
const sgn=v=>(v>0?"+":v<0?"−":"")+num(Math.abs(v));
const dShort=(d,y)=>{const [Y,m,dd]=d.split("-").map(Number);return new Date(Y,m-1,dd).toLocaleDateString(LOC,y?{month:"short",day:"numeric",year:"numeric"}:{month:"short",day:"numeric"})};
const dDays=(a,b)=>Math.round((new Date(b)-new Date(a))/864e5);
const LD=d=>{const [Y,m,dd]=d.split("-").map(Number);return +new Date(Y,m-1,dd)};
const addDays=(d,n)=>{const [Y,m,dd]=d.split("-").map(Number);const x=new Date(Y,m-1,dd+n);return x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0")};

function theme(print){
  const b=getComputedStyle(document.body),v=n=>b.getPropertyValue(n).trim();
  const noir=document.documentElement.getAttribute("data-skin")==="noir";
  const th={noir,disp:v("--display")||"system-ui, sans-serif",body:b.fontFamily||"system-ui, sans-serif",ac:v("--accent")||"#E5484D",bl:v("--blue")||"#26D7E8",gr:v("--green")||"#3DD68C",warn:"#FF8A5B",
    bg:v("--bg")||"#0F1114",sf:v("--surface")||"#191C20",fg:v("--fg")||"#fff",mu:v("--muted")||"#9aa",ln:v("--line")||"#2C3138",ac2:noir?"#FF3D8B":v("--accent")||"#E5484D",print:!!print};
  if(print){Object.assign(th,{bg:"#ffffff",sf:"#f3f5f8",fg:"#101418",mu:"#5a6472",ln:"#d5dae1",gr:"#1a9c5f",bl:"#0e8798",warn:"#d9531e"})}
  return th;
}

function Page(th,rtl){
  const cv=document.createElement("canvas");cv.width=PXW;cv.height=PXH;const c=cv.getContext("2d");c.scale(SC,SC);
  const P={cv,c,th,rtl};
  const mx=(x,w=0)=>rtl?PWd-x-w:x;
  P.mx=mx;
  P.bg=()=>{c.fillStyle=th.bg;c.fillRect(0,0,PWd,PHt);
    if(!th.print){
      let g=c.createRadialGradient(PWd*.85,0,0,PWd*.85,0,520);g.addColorStop(0,th.noir?"rgba(255,106,43,.22)":th.ac+"33");g.addColorStop(1,"rgba(0,0,0,0)");c.fillStyle=g;c.fillRect(0,0,PWd,PHt);
      g=c.createRadialGradient(0,PHt,0,0,PHt,520);g.addColorStop(0,th.noir?"rgba(38,215,232,.16)":th.bl+"22");g.addColorStop(1,"rgba(0,0,0,0)");c.fillStyle=g;c.fillRect(0,0,PWd,PHt);
      if(th.noir){c.strokeStyle="rgba(38,215,232,.05)";c.lineWidth=1;for(let x=34;x<PWd;x+=68){c.beginPath();c.moveTo(x,0);c.lineTo(x,PHt);c.stroke()}}
    }};
  P.rect=(x,y,w,h,r,fill,stroke,lw)=>{const X=mx(x,w);c.beginPath();if(c.roundRect)c.roundRect(X,y,w,h,r||0);else c.rect(X,y,w,h);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw||1;c.stroke()}};
  P.text=(s,x,y,o={})=>{s=String(s);const size=o.size||13,wt=o.w||500,fam=o.disp?th.disp:th.body;let sz=size;c.font=`${wt} ${sz}px ${fam}`;
    if(o.max){while(c.measureText(s).width>o.max&&sz>7){sz-=.5;c.font=`${wt} ${sz}px ${fam}`}}
    let al=o.align||"l";if(rtl&&!o.raw){al=al==="l"?"r":al==="r"?"l":"c"}
    const X=o.raw?x:rtl?PWd-x:x;if(o.raw)al=o.align||"l";c.textAlign=al==="l"?"left":al==="r"?"right":"center";c.textBaseline="alphabetic";c.direction=rtl&&!o.raw&&/[\u0590-\u08FF]/.test(s)?"rtl":"ltr";
    if(o.ls&&"letterSpacing" in c)c.letterSpacing=o.ls+"px";
    c.fillStyle=o.color||th.fg;c.fillText(s,X,y);if("letterSpacing" in c)c.letterSpacing="0px";c.direction="ltr";return c.measureText(s).width};
  P.tw=(s,size,wt,disp)=>{c.font=`${wt||500} ${size}px ${disp?th.disp:th.body}`;return c.measureText(String(s)).width};
  P.line=(x1,y1,x2,y2,col,lw,dash,raw)=>{c.beginPath();c.moveTo(raw?x1:mx(x1),y1);c.lineTo(raw?x2:mx(x2),y2);c.strokeStyle=col;c.lineWidth=lw||1;c.setLineDash(dash||[]);c.stroke();c.setLineDash([])};
  P.header=(sub)=>{
    // plate logo
    P.rect(M,36,34,34,8,th.ac);const x=mx(M,34);c.save();c.fillStyle=th.print?"#fff":th.bg;c.fillRect(x+7,50,20,4);c.fillRect(x+4,46,4,12);c.fillRect(x+26,46,4,12);c.restore();
    P.text("LiftLog",M+46,50,{size:15,w:800,disp:1,ls:1.5});P.text(tt("Transformation report").toUpperCase(),M+46,65,{size:9,w:600,color:th.mu,ls:1.6});
    P.text(sub||"",PWd-M,57,{size:11,w:600,color:th.mu,align:"r"});
    P.line(M,86,PWd-M,86,th.ln,1)};
  P.footer=(n,N)=>{P.line(M,PHt-48,PWd-M,PHt-48,th.ln,1);P.text(tt("Harder than last time"),M,PHt-28,{size:10,w:600,color:th.mu,ls:.6});P.text(tt(`Page ${n} of ${N}`),PWd-M,PHt-28,{size:10,w:600,color:th.mu,align:"r"})};
  P.title=(s,y,sub)=>{P.text(s,M,y,{size:26,w:800,disp:1});if(sub)P.text(sub,M,y+20,{size:12,w:500,color:th.mu})};
  P.panel=(x,y,w,h)=>P.rect(x,y,w,h,14,th.sf,th.ln,1);
  P.label=(s,x,y,o={})=>P.text(String(s).toUpperCase(),x,y,Object.assign({size:9.5,w:700,color:th.mu,ls:1.4},o));
  P.photo=(img,x,y,w,h,r)=>{const X=mx(x,w);c.save();c.beginPath();if(c.roundRect)c.roundRect(X,y,w,h,r||10);else c.rect(X,y,w,h);c.clip();c.fillStyle=th.sf;c.fillRect(X,y,w,h);
    if(img){const s=Math.max(w/img.width,h/img.height),dw=img.width*s,dh=img.height*s;c.drawImage(img,X+(w-dw)/2,y+(h-dh)/2,dw,dh)}c.restore();
    c.beginPath();if(c.roundRect)c.roundRect(X,y,w,h,r||10);else c.rect(X,y,w,h);c.strokeStyle=th.ln;c.lineWidth=1;c.setLineDash(img?[]:[4,4]);c.stroke();c.setLineDash([]);
    if(!img)P.text(tt("No photo"),x+w/2,y+h/2+4,{size:10,w:600,color:th.mu,align:"c"})};
  return P;
}

/* ---------- data ---------- */
function collect(o){
  const today=ymd();let from=o.range==="all"?"0000-00-00":addDays(today,-(+o.range));
  const W=(plan.weighins||[]).filter(x=>x&&x.w>0&&x.d>=from).slice().sort((a,b)=>a.d<b.d?-1:1).map(x=>({d:x.d,t:x.t,v:+toDisp(x.w),raw:x.w}));
  const dates=(typeof phDates==="function"&&PH.ready&&!PH.fail?phDates():[]).filter(d=>d>=from).sort();
  const sets=o.photos?dates.map(d=>({d,poses:PH_POSES.filter(([k])=>phOf(d,k)).map(([k])=>k),w:phWeight(d)})):[];
  return {W,sets,from,today};
}
function weeklyBins(W){if(W.length<2)return [];const d0=W[0].d,bins=[];W.forEach(x=>{const i=Math.floor(dDays(d0,x.d)/7);(bins[i]||(bins[i]={i,a:[]})).a.push(x)});
  return bins.filter(Boolean).map(b=>({i:b.i,v:b.a.reduce((s,x)=>s+x.v,0)/b.a.length,d:b.a[Math.floor(b.a.length/2)].d,n:b.a.length}))}
function stats(W,goal){
  const f=W[0],l=W[W.length-1],delta=l.v-f.v,days=Math.max(1,dDays(f.d,l.d)),weeks=days/7;
  const fav=goal==="gain"?delta>0:goal==="maintain"?Math.abs(delta)<=(isKg()?.5:1):delta<0;
  const bins=weeklyBins(W);let best=null;for(let i=1;i<bins.length;i++){const ch=bins[i].v-bins[i-1].v;const good=goal==="gain"?ch:-ch;if(best==null||good>best.good)best={ch,good,i}}
  const step=isKg()?2:5,ms=[];if(delta!==0){const dir=delta<0?-1:1;for(let k=1;k<=20;k++){const tgt=f.v+dir*step*k;const hit=W.find(x=>dir<0?x.v<=tgt:x.v>=tgt);if(!hit)break;ms.push({k:step*k,d:hit.d,dir})}}
  return {f,l,delta,days,weeks,fav,min:Math.min(...W.map(x=>x.v)),max:Math.max(...W.map(x=>x.v)),perWeek:delta/weeks,best,ms,bins};
}

/* ---------- photos ---------- */
const imgCache=new Map();
async function loadImg(id){if(imgCache.has(id))return imgCache.get(id);let im=null;
  try{const r=await phGet(id);if(r&&r.blob){if(window.createImageBitmap){try{im=await createImageBitmap(r.blob)}catch(e){im=null}}
    if(!im){im=await new Promise((res,rej)=>{const u=URL.createObjectURL(r.blob),i=new Image();i.onload=()=>{res(i)};i.onerror=()=>rej(new Error("img"));i.src=u;setTimeout(()=>URL.revokeObjectURL(u),30000)})}}}catch(e){im=null}
  imgCache.set(id,im);return im}
const poseImg=(d,k)=>phOf(d,k)?loadImg(phOf(d,k).id):Promise.resolve(null);

/* ---------- pages ---------- */
function drawChart(P,W,bx,y,w,h,bins){
  const {c,th}=P,x=P.mx(bx,w),vs=W.map(p=>p.v),lo0=Math.min(...vs),hi0=Math.max(...vs),pad=Math.max((hi0-lo0)*.15,isKg()?1:2);
  const step=(()=>{const r=hi0-lo0+2*pad;for(const s of [1,2,5,10,20,50])if(r/s<=5)return s;return 100})();
  const lo=Math.floor((lo0-pad)/step)*step,hi=Math.ceil((hi0+pad)/step)*step;
  const pl=44,pr=10,pt=10,pb=26,iw=w-pl-pr,ih=h-pt-pb,t0=LD(W[0].d),t1=LD(W[W.length-1].d)||t0+1;
  const X=d=>x+pl+(LD(d)-t0)/Math.max(1,t1-t0)*iw,Y=v=>y+pt+(hi-v)/(hi-lo)*ih;
  const T=(s,tx,ty,o)=>P.text(s,tx,ty,Object.assign({raw:1},o)),Ln=(x1,y1,x2,y2,col,lw)=>P.line(x1,y1,x2,y2,col,lw,null,1);
  for(let v=lo;v<=hi+1e-6;v+=step){Ln(x+pl,Y(v),x+w-pr,Y(v),th.ln,1);T(num(v,0),x+pl-8,Y(v)+3.5,{size:10,w:500,color:th.mu,align:"r"})}
  const n=Math.min(5,Math.max(2,Math.round(iw/110)));
  for(let i=0;i<n;i++){const t=t0+(t1-t0)*i/(n-1),d=new Date(t),s=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
    T(dShort(s),X(s),y+h-6,{size:10,w:500,color:th.mu,align:i===0?"l":i===n-1?"r":"c"})}
  const line=bins.length>=3?bins.map(b=>[X(b.d),Y(b.v)]):W.map(p=>[X(p.d),Y(p.v)]);
  const g=c.createLinearGradient(0,y+pt,0,y+pt+ih);g.addColorStop(0,th.ac+"55");g.addColorStop(1,th.ac+"00");
  c.beginPath();line.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.lineTo(line[line.length-1][0],y+pt+ih);c.lineTo(line[0][0],y+pt+ih);c.closePath();c.fillStyle=g;c.fill();
  if(bins.length>=3)W.forEach(p=>{c.beginPath();c.arc(X(p.d),Y(p.v),2.2,0,7);c.fillStyle=th.fg;c.globalAlpha=.4;c.fill();c.globalAlpha=1});
  c.beginPath();line.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.strokeStyle=th.ac;c.lineWidth=3;c.lineJoin="round";c.lineCap="round";c.stroke();
  const e=line[line.length-1],s0=line[0];[[s0,th.mu],[e,th.ac]].forEach(([p,col])=>{c.beginPath();c.arc(p[0],p[1],5,0,7);c.fillStyle=th.bg;c.fill();c.lineWidth=2.5;c.strokeStyle=col;c.stroke()});
}
function pgCover(P,D,S,imgs,N,n,span){
  const {th}=P;P.bg();P.header(span);
  const gain=S.delta>0,none=Math.abs(S.delta)<.05;
  P.label(none?tt("Total change"):gain?tt("Total gained"):tt("Total lost"),M,150,{size:11});
  const big=num(Math.abs(S.delta));const c=P.c;
  c.font=`800 112px ${th.disp}`;const bw=c.measureText(big).width;
  const gr=c.createLinearGradient(P.mx(M,bw),0,P.mx(M,bw)+bw,0);gr.addColorStop(0,th.ac);gr.addColorStop(1,th.ac2);
  P.text(big,M,250,{size:112,w:800,disp:1,color:gr});P.text(wU(),M+bw+12,250,{size:28,w:700,disp:1,color:th.mu});
  const sub=tt("in "+phSpan(Math.max(1,S.days)));P.text(sub,M,284,{size:15,w:600,color:th.fg});
  P.text(`${dShort(S.f.d,1)} → ${dShort(S.l.d,1)}`,M,306,{size:12,w:500,color:th.mu});
  const tiles=[[tt("Start"),num(S.f.v)+" "+wU()],[tt("Now"),num(S.l.v)+" "+wU()],[tt("Weigh-ins"),String(D.W.length)],[tt("Photo sets"),String(D.sets.length)]];
  const tw=(CW-3*12)/4;tiles.forEach((t,i)=>{const x=M+i*(tw+12);P.panel(x,340,tw,76);P.label(t[0],x+14,364,{size:9});P.text(t[1],x+14,396,{size:t[1].length>8?19:22,w:800,disp:1,max:tw-24})});
  // hero: first vs latest photo, or the chart
  const y0=444;
  if(imgs&&imgs.a&&imgs.b){const gap=18,fw=(CW-gap)/2,fh=Math.min(fw*4/3,PHt-y0-110);const ww=fh*3/4;
    [[imgs.a,S.f,imgs.da,0,tt("Start")],[imgs.b,S.l,imgs.db,1,tt("Latest")]].forEach(([im,pt,d,i,lab])=>{const x=M+i*(fw+gap)+(fw-ww)/2;P.photo(im,x,y0,ww,fh,14);
      P.rect(x+10,y0+10,P.tw(lab.toUpperCase(),9,700)+16+8,20,10,th.print?"#101418cc":"#070A12cc");P.text(lab.toUpperCase(),x+22,y0+24,{size:9,w:700,color:"#fff",ls:1.2});
      P.text(dShort(d,1),x+ww/2,y0+fh+20,{size:12,w:700,color:th.fg,align:"c"});P.text(num(pt.v)+" "+wU(),x+ww/2,y0+fh+38,{size:12,w:500,color:th.mu,align:"c"})})}
  else{P.panel(M,y0,CW,330);P.label(tt("Weekly average"),M+18,y0+28);drawChart(P,D.W,M+10,y0+36,CW-20,284,S.bins)}
  P.text(tt("Made on this phone. Nothing was uploaded."),M,PHt-64,{size:10,w:500,color:th.mu});
  P.footer(n,N);
}
function pgJourney(P,D,S,N,n,goal){
  const {th}=P;P.bg();P.header();P.title(tt("Weight journey"),128,`${dShort(S.f.d,1)} → ${dShort(S.l.d,1)}`);
  P.panel(M,168,CW,330);P.label(tt("Weekly average"),M+18,196);
  // legend
  {const lw=P.tw(tt("Daily weigh-ins"),10,500);P.text(tt("Daily weigh-ins"),PWd-M-18,196,{size:10,w:500,color:th.mu,align:"r"});P.c.beginPath();P.c.arc(P.mx(PWd-M-18-lw-10,0),193,2.6,0,7);P.c.fillStyle=th.fg;P.c.globalAlpha=.45;P.c.fill();P.c.globalAlpha=1}
  drawChart(P,D.W,M+10,206,CW-20,284,S.bins);
  const items=[[tt("Lowest"),num(S.min)+" "+wU()],[tt("Highest"),num(S.max)+" "+wU()],[tt("Average per week"),sgn(S.perWeek)+" "+wU()],[tt("Best week"),S.best?sgn(S.best.ch)+" "+wU():"—"]];
  const tw=(CW-3*12)/4;items.forEach((t,i)=>{const x=M+i*(tw+12);P.panel(x,514,tw,70);P.label(t[0],x+14,538,{size:8.5,max:tw-24});P.text(t[1],x+14,568,{size:18,w:800,disp:1,max:tw-24})});
  // week by week
  const bins=S.bins.slice(-12);P.panel(M,600,CW,176);P.label(tt("Week by week"),M+18,628);
  if(bins.length>1){const bw=(CW-36)/bins.length,base=700,maxA=Math.max(.1,...bins.slice(1).map((b,i)=>Math.abs(b.v-bins[i].v)));
    P.line(M+18,base,PWd-M-18,base,th.ln,1);
    bins.forEach((b,i)=>{const x=M+18+i*bw;if(i===0){P.text(tt("Start"),x+bw/2,base+4,{size:8.5,w:600,color:th.mu,align:"c"});return}
      const ch=b.v-bins[i-1].v,good=goal==="gain"?ch>0:goal==="maintain"?Math.abs(ch)<.5:ch<0,h=Math.max(3,Math.abs(ch)/maxA*44);
      P.rect(x+bw*.2,ch<0?base:base-h,bw*.6,h,3,good?th.gr:th.warn);
      P.text(sgn(ch),x+bw/2,ch<0?base+h+13:base-h-5,{size:8.5,w:700,color:th.fg,align:"c",max:bw});
      P.text(tt("Week "+(b.i+1)),x+bw/2,764,{size:8,w:500,color:th.mu,align:"c",max:bw})})}
  // milestones
  P.panel(M,792,CW,PHt-792-70);P.label(tt("Milestones"),M+18,820);
  const ms=S.ms.slice(0,8);
  if(!ms.length)P.text(tt("Keep logging. Milestones show up as your weight moves."),M+18,852,{size:12,color:th.mu});
  ms.forEach((m,i)=>{const col=i%2,row=Math.floor(i/2),x=M+18+col*(CW/2),y=846+row*38;P.rect(x,y-14,26,26,13,th.ac+"33");P.text("✓",x+13,y+4,{size:13,w:800,color:th.ac,align:"c"});
    P.text(`${m.dir<0?tt("Down"):tt("Up")} ${m.k} ${wU()}`,x+36,y+2,{size:14,w:700,disp:1});P.text(dShort(m.d,1),x+36,y+17,{size:10,w:500,color:th.mu})});
  P.footer(n,N);
}
function pgLog(P,D,rows,prevVal,N,n,part,parts,goal){
  const {th}=P;P.bg();P.header();P.title(tt("Every weigh-in")+(part>0?" ("+tt("continued")+")":""),128,tt(D.W.length===1?"1 weigh-in":`${D.W.length} weigh-ins`));
  const per=30,colW=(CW-28)/2,y0=168,rh=25;
  rows.forEach((r,i)=>{const col=Math.floor(i/per),ri=i%per,x=M+col*(colW+28),y=y0+ri*rh;
    if(ri%2===0)P.rect(x,y,colW,rh,6,th.sf);
    P.text(dShort(r.d,1),x+10,y+17,{size:12,w:600});
    P.text(num(r.v)+" "+wU(),x+colW-92,y+17,{size:12.5,w:800,disp:1,align:"r"});
    if(r.ch!=null){const good=goal==="gain"?r.ch>0:goal==="maintain"?Math.abs(r.ch)<.5:r.ch<0,col2=Math.abs(r.ch)<.05?th.mu:good?th.gr:th.warn;
      P.text(Math.abs(r.ch)<.05?"0.0":sgn(r.ch),x+colW-10,y+17,{size:11.5,w:700,color:col2,align:"r"})}});
  P.footer(n,N);
}
function pgBA(P,D,S,imgs,N,n){
  const {th}=P;P.bg();P.header();P.title(tt("Before and after"),128,`${dDays(imgs.da,imgs.db)>0?tt(phSpan(dDays(imgs.da,imgs.db))):""}`);
  const gap=8,fw=(CW-4*gap)/5,fh=fw*4/3;
  const strip=(y,lab,d,w,list)=>{P.rect(M,y,P.tw(lab.toUpperCase(),9.5,700)+22,22,11,th.ac);P.text(lab.toUpperCase(),M+11,y+15,{size:9.5,w:700,color:th.print?"#fff":th.bg,ls:1.2});
    P.text(dShort(d,1),M+P.tw(lab.toUpperCase(),9.5,700)+36,y+16,{size:15,w:800,disp:1});if(w)P.text(num(+toDisp(w))+" "+wU(),PWd-M,y+16,{size:15,w:800,disp:1,color:th.mu,align:"r"});
    PH_POSES.forEach(([k,nm],i)=>{const x=M+i*(fw+gap);P.photo(list[i],x,y+34,fw,fh,10);P.text(tt(nm),x+fw/2,y+34+fh+16,{size:9.5,w:600,color:th.mu,align:"c",max:fw})})};
  strip(168,tt("Start"),imgs.da,phWeight(imgs.da)||(S?S.f.raw:0),imgs.la);
  const my=168+34+fh+34;
  if(S){P.rect(M,my+4,CW,50,12,th.sf,th.ln,1);P.text(`${sgn(S.delta)} ${wU()}`,M+CW/2,my+36,{size:24,w:800,disp:1,align:"c",color:S.fav?th.gr:th.warn})}
  strip(my+74,tt("Latest"),imgs.db,phWeight(imgs.db)||(S?S.l.raw:0),imgs.lb);
  if(S){const y=my+74+34+fh+44,pc=S.f.v?S.delta/S.f.v*100:0,wa=(typeof phWaist==="function"?[phWaist(imgs.da),phWaist(imgs.db)]:[0,0]);
   const t=[[tt("Weight change"),sgn(S.delta)+" "+wU()],[tt("Percent"),sgn(pc)+"%"],[tt("Time between"),tt(phSpan(Math.max(1,dDays(imgs.da,imgs.db))))]];
   if(wa[0]&&wa[1]){const f=v=>msCm()?v*2.54:v;t.push([tt("Waist"),sgn(f(wa[1])-f(wa[0]))+" "+msU()])}
   const tw=(CW-(t.length-1)*12)/t.length;t.forEach((q,i)=>{const x=M+i*(tw+12);P.panel(x,y,tw,70);P.label(q[0],x+14,y+25,{size:8.5,max:tw-24});P.text(q[1],x+14,y+55,{size:20,w:800,disp:1,max:tw-24})})}
  P.footer(n,N);
}
function pgTL(P,D,items,N,n,part){
  const {th}=P;P.bg();P.header();P.title(tt("Photo timeline")+(part>0?" ("+tt("continued")+")":""),128,tt(D.sets.length===1?"1 photo set":`${D.sets.length} photo sets`));
  const gap=16,cw=(CW-2*gap)/3,ph=cw*4/3,rowH=ph+58;
  items.forEach((it,i)=>{const col=i%3,row=Math.floor(i/3),x=M+col*(cw+gap),y=168+row*rowH;P.photo(it.img,x,y,cw,ph,12);
    P.text(dShort(it.d,1),x+2,y+ph+20,{size:14,w:800,disp:1,max:cw-4});
    const wk=it.week!=null?tt("Week "+(it.week+1)):"";const wv=it.w?num(+toDisp(it.w))+" "+wU():"";
    P.text([wv,wk].filter(Boolean).join("  ·  "),x+2,y+ph+38,{size:11,w:500,color:th.mu,max:cw-4})});
  P.footer(n,N);
}

/* ---------- PDF writer ---------- */
function makePDF(jpegs,title){
  const enc=new TextEncoder(),parts=[],off=[];let len=0;
  const push=b=>{if(typeof b==="string")b=enc.encode(b);parts.push(b);len+=b.length};
  const obj=(n,fn)=>{off[n]=len;push(`${n} 0 obj\n`);fn();push("\nendobj\n")};
  push("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n");
  const N=jpegs.length;
  obj(1,()=>push("<< /Type /Catalog /Pages 2 0 R >>"));
  obj(2,()=>push(`<< /Type /Pages /Count ${N} /Kids [${jpegs.map((_,i)=>`${3+i*3} 0 R`).join(" ")}] >>`));
  jpegs.forEach((j,i)=>{const p=3+i*3,ct=p+1,im=p+2;
    obj(p,()=>push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /Im0 ${im} 0 R >> >> /Contents ${ct} 0 R >>`));
    const cs="q 612 0 0 792 0 0 cm /Im0 Do Q";
    obj(ct,()=>push(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));
    obj(im,()=>{push(`<< /Type /XObject /Subtype /Image /Width ${j.w} /Height ${j.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${j.data.length} >>\nstream\n`);push(j.data);push("\nendstream")})});
  const info=3+N*3;obj(info,()=>push(`<< /Title (${String(title).replace(/[^\x20-\x7e]/g,"").replace(/([()\\])/g,"\\$1")}) /Producer (LiftLog) >>`));
  const xr=len;push(`xref\n0 ${info+1}\n0000000000 65535 f \n`);for(let i=1;i<=info;i++)push(String(off[i]).padStart(10,"0")+" 00000 n \n");
  push(`trailer\n<< /Size ${info+1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xr}\n%%EOF\n`);
  return new Blob(parts,{type:"application/pdf"});
}
const toJpeg=cv=>new Promise((res,rej)=>cv.toBlob(b=>b?b.arrayBuffer().then(a=>res({data:new Uint8Array(a),w:cv.width,h:cv.height})):rej(new Error("jpeg")),"image/jpeg",.88));

/* ---------- build ---------- */
async function build(o,onProg){
  const D=collect(o);if(!D.W.length&&!D.sets.length)throw new Error("empty");
  const goal=plan.goal||"lose",th=theme(o.print),rtl=RTL();
  try{await Promise.all([document.fonts.load(`800 40px ${th.disp}`),document.fonts.load(`700 14px ${th.body}`),document.fonts.load(`500 14px ${th.body}`)])}catch(e){}
  const hasW=D.W.length>=2,S=hasW?stats(D.W,goal):null;
  // pages plan
  const plan_=[];
  const withPh=D.sets.length>0;let imgs=null;
  if(withPh){const da=D.sets[0].d,db=D.sets[D.sets.length-1].d;
    const fa=phFirst(da),fb=phFirst(db),both=PH_POSES.find(([k])=>phOf(da,k)&&phOf(db,k));
    imgs={da,db,a:null,b:null,la:[],lb:[],multi:D.sets.length>1&&da!==db,pk:both?both[0]:null,fa,fb}}
  if(hasW){plan_.push("cover");plan_.push("journey")}else if(withPh)plan_.push("cover");else plan_.push("cover");
  let logParts=[];
  if(hasW&&o.log){const rows=D.W.map((x,i)=>({d:x.d,v:x.v,ch:i?x.v-D.W[i-1].v:null}));for(let i=0;i<rows.length;i+=60)logParts.push(rows.slice(i,i+60))}
  logParts.forEach((_,i)=>plan_.push("log"+i));
  const baOK=withPh&&imgs.multi;if(baOK)plan_.push("ba");
  const tlParts=[];if(withPh){for(let i=0;i<D.sets.length;i+=6)tlParts.push(D.sets.slice(i,i+6))}
  tlParts.forEach((_,i)=>plan_.push("tl"+i));
  const N=plan_.length;const first=D.W[0],last=D.W[D.W.length-1];
  const span=D.W.length?`${dShort(first.d,1)} – ${dShort(last.d,1)}`:(D.sets.length?`${dShort(D.sets[0].d,1)} – ${dShort(D.sets[D.sets.length-1].d,1)}`:"");
  // photos for cover + before/after
  if(withPh){const ca=imgs.fa&&await poseImg(imgs.da,imgs.pk||imgs.fa),cb=imgs.fb&&await poseImg(imgs.db,imgs.pk||imgs.fb);imgs.a=ca;imgs.b=imgs.multi?cb:null;if(!imgs.multi)imgs.a=null}
  const jp=[];
  for(let i=0;i<N;i++){
    onProg&&onProg(i+1,N);await new Promise(r=>setTimeout(r,30));
    const P=Page(th,rtl),id=plan_[i],n=i+1;
    if(id==="cover"){
      if(hasW)pgCover(P,D,S,imgs&&imgs.a&&imgs.b?imgs:null,N,n,span);
      else{ // photos only: a simple cover using the first and latest photo
        P.bg();P.header(span);P.text(tt("Transformation report"),M,170,{size:34,w:800,disp:1});
        const L=D.sets,k=imgs.fa||"front";const a=await poseImg(L[0].d,imgs.fa),b=await poseImg(L[L.length-1].d,imgs.fb);const gap=18,fw=(CW-gap)/2,fh=Math.min(fw*4/3,PHt-260-110),ww=fh*3/4;
        [[a,L[0].d],[b,L[L.length-1].d]].forEach(([im,d],j)=>{if(j===1&&L.length<2)return;const x=M+j*(fw+gap)+(fw-ww)/2;P.photo(im,x,210,ww,fh,14);if(L.length>1){const lab=(j?tt("Latest"):tt("Start")).toUpperCase();P.rect(x+10,220,P.tw(lab,9,700)+24,20,10,th.print?"#101418cc":"#070A12cc");P.text(lab,x+22,234,{size:9,w:700,color:"#fff",ls:1.2})}P.text(dShort(d,1),x+ww/2,210+fh+22,{size:13,w:700,align:"c"})});
        P.footer(n,N)}
    }else if(id==="journey")pgJourney(P,D,S,N,n,goal);
    else if(id.startsWith("log")){const j=+id.slice(3);pgLog(P,D,logParts[j],null,N,n,j,logParts.length,goal)}
    else if(id==="ba"){imgs.la=await Promise.all(PH_POSES.map(([k])=>poseImg(imgs.da,k)));imgs.lb=await Promise.all(PH_POSES.map(([k])=>poseImg(imgs.db,k)));pgBA(P,D,S,imgs,N,n)}
    else if(id.startsWith("tl")){const j=+id.slice(2),items=[];for(const s of tlParts[j]){const k=s.poses.includes("front")?"front":s.poses[0];items.push({d:s.d,w:s.w,img:k?await poseImg(s.d,k):null,week:Math.floor(dDays(D.sets[0].d,s.d)/7)})}pgTL(P,D,items,N,n,j)}
    jp.push(await toJpeg(P.cv));
    if(i===0)build.preview=P.cv.toDataURL("image/jpeg",.6);
    P.cv.width=P.cv.height=1;
  }
  imgCache.forEach(v=>{try{v&&v.close&&v.close()}catch(e){}});imgCache.clear();
  return {blob:makePDF(jp,"LiftLog report"),pages:N,preview:build.preview,name:`LiftLog-report-${ymd()}.pdf`};
}
window.LLReport={build,collect,makePDF};
})();
