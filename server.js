"use strict";
// Ring Legends - servidor online. Node 18+, SEM dependências (WebSocket implementado com módulos nativos).
const http=require("http"),fs=require("fs"),path=require("path"),crypto=require("crypto");
const PORT=+process.env.PORT||3000,FILL=process.env.FILL_BOTS!=="0",HP0=+process.env.HP||100,PI=Math.PI,TICK=1000/30;
const DATA=path.join(__dirname,"data.json");let RANK={};try{RANK=JSON.parse(fs.readFileSync(DATA,"utf8"))}catch(e){}
let sv=0;const saveRank=()=>{clearTimeout(sv);sv=setTimeout(()=>fs.writeFile(DATA,JSON.stringify(RANK),()=>{}),2000)};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),gh=(x,z)=>Math.abs(x)<6&&Math.abs(z)<6?.6:0,r2=v=>Math.round(v*100)/100;
const turn=(a,b,k)=>{const d=((b-a+PI)%(2*PI)+2*PI)%(2*PI)-PI;return a+d*Math.min(1,k)};
const hum=f=>!!f.p&&!f.auto;
const NCU=[10,15,12,20,12,8,11,11,6],rcu=()=>NCU.map(n=>(Math.random()*n)|0),cleanCu=a=>Array.isArray(a)?NCU.map((n,i)=>{const x=a[i]|0;return x>=0&&x<n?x:0}):[1,0,0,0,0,0,0,0,0],need=m=>m==="f"?6:2*m;

/* ================= SIMULAÇÃO (autoritativa) ================= */
class Match{
constructor(mode,slots){this.mode=mode;this.it=[];this.gi=8;this.ev=[];this.win=-1;this.ended=false;const cnt=[0,0];
this.F=slots.map((s,k)=>{const i=cnt[s.team]++,ff=mode==="f"?2*PI*k/slots.length+1e-4:0;return{i:k,team:s.team,p:s.p,name:s.name,cu:s.cu,bot:!s.p,auto:!s.p,
x:ff?Math.sin(ff)*3.8:(i-(mode-1)/2)*2.2,z:ff?Math.cos(ff)*3.8:s.team?3.5:-3.5,y:.6,vx:0,vz:0,vy:0,mvx:0,mvz:0,lmx:0,lmz:0,buff:0,face:ff?ff+PI:s.team?PI:0,hp:HP0,sp:0,st:"idle",t:0,cd:0,comboT:0,combo:0,kind:"",dur:1,hitAt:0,done:false,hold:null,heldBy:null,out:0,blk:false,walk:0,carryT:0,ai:{t:Math.random()+.5,blk:0},mx:0,mz:0,bi:0,q:[],ko:false}})}
foes(f){return this.F.filter(o=>o.team!==f.team&&!o.ko)}
front(f,r,dm,dn){let b=null,bd=1e9;for(const o of this.foes(f)){if(o.st==="fly"||o.heldBy||o.st==="dash"||(o.st==="down"&&!dn))continue;const dx=o.x-f.x,dz=o.z-f.z,d=Math.hypot(dx,dz);if(d>r||Math.abs(o.y-f.y)>1)continue;if((dx*Math.sin(f.face)+dz*Math.cos(f.face))/(d||1)<dm)continue;if(d<bd){bd=d;b=o}}return b}
aim(f){let b=null,bd=3.4;for(const o of this.foes(f)){const d=Math.hypot(o.x-f.x,o.z-f.z);if(d<bd&&o.st!=="fly"){bd=d;b=o}}if(b)f.face=Math.atan2(b.x-f.x,b.z-f.z)}
atk(f,k){if(f.cd>0||f.ko)return;
if(f.st==="carry"){if(k==="g"){f.st="atk";f.kind="t";f.dur=f.t=.35;f.hitAt=.3;f.done=false;f.cd=.3}return}
if(f.st!=="idle"||(k==="s"&&f.sp<100))return;
if(k==="d"){const l=Math.hypot(f.lmx,f.lmz),dx=l>.2?f.lmx/l:-Math.sin(f.face),dz=l>.2?f.lmz/l:-Math.cos(f.face);f.st="dash";f.t=f.dur=.3;f.cd=.9;f.vx=dx*20;f.vz=dz*20;f.blk=false;if(l>.2)f.face=Math.atan2(dx,dz);return}
if(k==="e"){f.st="taunt";f.t=f.dur=1.2;f.cd=2.4;f.sp=Math.min(100,f.sp+18);f.kind="e";return}
if(hum(f))this.aim(f);
const T={p:[.3,.15,.34],k:[.5,.25,.6],g:[.35,.15,.5],s:[.9,.45,1]}[k];if(!T)return;f.st="atk";f.kind=k;f.dur=f.t=T[0];f.hitAt=T[1];f.cd=T[2];f.done=false;const lg={p:2.4,k:3.6}[k]||0;f.vx+=Math.sin(f.face)*lg;f.vz+=Math.cos(f.face)*lg;if(k==="s")f.sp=0}
resolve(f){const k=f.kind;
if(k==="p"){const o=this.front(f,1.7,.3);if(!o)return;f.combo=f.comboT>0?f.combo+1:1;f.comboT=.7;const fin=f.combo>=3;if(fin)f.combo=0;this.hit(f,o,fin?11:5,fin?7:3,fin,fin?"COMBO!":"POW!")}
else if(k==="k"){const o=this.front(f,2,.3);if(o)this.hit(f,o,9,6,false,"CHUTE!")}
else if(k==="s"){this.ev.push(["s",r2(f.x),r2(f.y),r2(f.z),f.i]);for(const o of this.foes(f)){const dx=o.x-f.x,dz=o.z-f.z;if(Math.hypot(dx,dz)<2.6&&(dx*Math.sin(f.face)+dz*Math.cos(f.face))>-.5)this.hit(f,o,30,10,true,"BOOM!")}}
else if(k==="g"){const o=this.front(f,1.8,.3,true);if(o&&!o.blk){if(o.hold)this.rel(o);o.heldBy=f;o.st="held";f.hold=o;f.st="carry";f.carryT=0;this.ev.push(["g",f.i,o.i])}}
else if(k==="t"){const o=f.hold;if(!o)return;f.hold=null;o.heldBy=null;o.st="fly";o.vy=7;o.vx=Math.sin(f.face)*10;o.vz=Math.cos(f.face)*10;o.by=f;o.y=f.y+1.4}}
hit(a,b,d,kb,dn,tx){if(b.ko||b.st==="fly")return;if(b.st==="dash"){this.ev.push(["d",r2(b.x),r2(b.y),r2(b.z)]);return}let bl=false;if(b.blk&&b.st==="idle"){d*=.2;kb*=.3;dn=false;bl=true}
if(b.hold)this.rel(b);b.hp-=d;b.sp=Math.min(100,b.sp+d*1.1);a.sp=Math.min(100,a.sp+d*.9);
const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;b.vx=dx/l*kb;b.vz=dz/l*kb;if(!bl){b.st=dn?"down":"hit";b.t=dn?1.4:.3}
this.ev.push(["h",r2(b.x),r2(b.y),r2(b.z),d>12?1:0,bl?1:0,tx,a.i,b.i]);if(b.hp<=0)this.ko(b,"KO!")}
rel(h){const t=h.hold;if(t){t.heldBy=null;t.st=t.ko?"down":"hit";t.t=.4;h.hold=null}if(h.st==="carry")h.st="idle"}
ko(b,w){if(b.ko)return;b.ko=true;b.hp=0;b.st="down";if(b.hold)this.rel(b);if(b.heldBy)this.rel(b.heldBy);this.ev.push(["k",b.i,w]);this.chk(b.team)}
chk(lt){if(this.win>=0)return;const al=[...new Set(this.F.filter(o=>!o.ko).map(o=>o.team))];if(!al.length)this.win=lt;else if(al.length===1)this.win=al[0]}
land(f){const flo=f.y<.3;f.st="down";f.t=1.8;f.vx=f.vy=f.vz=0;f.sp=Math.min(100,f.sp+15);if(f.by)f.by.sp=Math.min(100,f.by.sp+20);f.hp-=14+(flo?6:0);this.ev.push(["l",r2(f.x),r2(f.y),r2(f.z),flo?1:0,f.i]);if(f.hp<=0)this.ko(f,"KO!")}
bot(f,dt){const A=f.ai;A.t-=dt;const ts=this.foes(f);if(!ts.length)return[0,0];
if(f.y<.3){f.face=turn(f.face,Math.atan2(-f.x,-f.z),dt*8);const l=Math.hypot(f.x,f.z)||1;return[-f.x/l,-f.z/l]}
if(f.st==="carry"){const a=Math.atan2(f.x,f.z);f.face=turn(f.face,a,dt*7);if(f.carryT>1.6&&Math.abs(((a-f.face+PI)%(2*PI)+2*PI)%(2*PI)-PI)<.5)this.atk(f,"g");return[Math.sin(a)*.6,Math.cos(a)*.6]}
if(f.st!=="idle")return[0,0];let t=ts[0],bd=1e9;for(const o of ts){const d=Math.hypot(o.x-f.x,o.z-f.z);if(d<bd){bd=d;t=o}}
const dx=t.x-f.x,dz=t.z-f.z;f.face=turn(f.face,Math.atan2(dx,dz),dt*8);A.blk-=dt;f.blk=A.blk>0;if(f.blk)return[0,0];if(bd<2.2&&t.st==="atk"&&Math.random()<dt*2.5){this.atk(f,"d");return[0,0]}
if(bd>1.5)return[dx/bd*.85,dz/bd*.85];
if(A.t<=0){A.t=.42+Math.random()*.55;const r=Math.random();if(f.sp>=100)this.atk(f,"s");else if(r<.45)this.atk(f,"p");else if(r<.65)this.atk(f,"k");else if(r<.82)this.atk(f,"g");else A.blk=.8}return[0,0]}
cons(f){if(f.st==="fly")return;if(f.y>.3){f.x=clamp(f.x,-5.5,5.5);f.z=clamp(f.z,-5.5,5.5);f.y=.6}
else{f.x=clamp(f.x,-20,20);f.z=clamp(f.z,-20,20);f.y=0;if(Math.abs(f.x)<6.3&&Math.abs(f.z)<6.3){if(f.st==="idle"){if(Math.abs(f.x)>Math.abs(f.z))f.x=Math.sign(f.x)*5.4;else f.z=Math.sign(f.z)*5.4;f.y=.6;f.out=0}else{if(Math.abs(f.x)>Math.abs(f.z))f.x=Math.sign(f.x)*6.4;else f.z=Math.sign(f.z)*6.4}}}}
step(f,dt,mx,mz){f.cd-=dt;f.comboT-=dt;f.buff-=dt;f.lmx=mx;f.lmz=mz;if(f.st!=="idle"&&f.st!=="carry"){f.walk=0;f.mvx=f.mvz=0}
switch(f.st){
case"fly":f.vy-=22*dt;f.x+=f.vx*dt;f.z+=f.vz*dt;f.y+=f.vy*dt;{const g=gh(f.x,f.z);if(f.y<=g&&f.vy<0){f.y=g;this.land(f)}}break;
case"held":f.carryT=0;break;
case"down":f.t-=dt;if(f.t<=0&&!f.ko)f.st="idle";break;
case"hit":f.t-=dt;if(f.t<=0)f.st="idle";break;
case"taunt":f.t-=dt;if(f.t<=0)f.st="idle";break;
case"dash":f.t-=dt;if(f.t<=0)f.st="idle";break;
case"atk":f.t-=dt;if(!f.done&&f.t<=f.hitAt){f.done=true;this.resolve(f)}if(f.t<=0&&f.st==="atk")f.st="idle";break;
case"idle":case"carry":{const l=Math.hypot(mx,mz),stand=f.blk&&f.st==="idle",sp=(f.st==="carry"?2.6:4.3)*(l>.92?1.22:1)*(f.buff>0?1.3:1);
if(f.st==="carry"){f.carryT+=dt;if(f.carryT>(hum(f)?4:5)){const h=f.hold;if(h){h.heldBy=null;h.st="hit";h.t=.4;f.hold=null;this.ev.push(["x",f.i])}f.st="idle"}}
const k=Math.min(1,dt*(l>.08&&!stand?9:13));f.mvx+=((stand?0:mx*sp)-f.mvx)*k;f.mvz+=((stand?0:mz*sp)-f.mvz)*k;f.x+=f.mvx*dt;f.z+=f.mvz*dt;f.walk=Math.min(1.3,Math.hypot(f.mvx,f.mvz)/4.3);
if(l>.08&&!stand&&(hum(f)||f.st==="carry"))f.face=turn(f.face,Math.atan2(mx,mz),dt*14)}}
if(f.st!=="fly"&&f.st!=="held"){f.x+=f.vx*dt;f.z+=f.vz*dt;const k=Math.exp(-9*dt);f.vx*=k;f.vz*=k;this.cons(f)}
if(f.y<.3&&!f.ko&&f.st!=="fly"){f.out+=dt;if(f.out>10)this.ko(f,"COUNT OUT!")}else if(f.y>.3)f.out=0}
tick(dt){const now=Date.now();
for(const f of this.F){let mx=0,mz=0;
if(f.p&&!f.auto&&!f.p.c&&now-f.p.dcAt>3000)f.auto=true;
if(this.win<0&&!f.ko){
if(hum(f)){const l=Math.hypot(f.mx,f.mz);mx=l>1?f.mx/l:f.mx;mz=l>1?f.mz/l:f.mz;while(f.q.length)this.atk(f,f.q.shift());f.blk=!!f.bi&&f.st==="idle"}
else[mx,mz]=this.bot(f,dt)}
this.step(f,dt,mx,mz)}
for(const f of this.F)if(f.hold){const t=f.hold;t.x=f.x+Math.sin(f.face);t.z=f.z+Math.cos(f.face);t.y=f.y+1.6;t.face=f.face}
const F=this.F;for(let i=0;i<F.length;i++)for(let j=i+1;j<F.length;j++){const a=F[i],b=F[j];if(a.ko||b.ko||a.st==="fly"||b.st==="fly"||a.heldBy||b.heldBy||a.st==="down"||b.st==="down"||Math.abs(a.y-b.y)>.5)continue;
const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d<.8&&d>.001){const p=(.8-d)/2;a.x-=dx/d*p;a.z-=dz/d*p;b.x+=dx/d*p;b.z+=dz/d*p}}if(this.win<0)this.gifts(dt)}
gifts(dt){this.gi-=dt;if(this.gi<=0&&this.it.length<2){this.gi=11+Math.random()*5;this.it.push({x:(Math.random()-.5)*8,z:(Math.random()-.5)*8,k:(Math.random()*3)|0,life:16})}
for(let i=this.it.length-1;i>=0;i--){const g=this.it[i];g.life-=dt;const f=this.F.find(o=>!o.ko&&o.y>.3&&o.st!=="fly"&&o.st!=="held"&&Math.hypot(o.x-g.x,o.z-g.z)<.95);if(f||g.life<=0){if(f){if(g.k===0)f.hp=Math.min(HP0,f.hp+25);else if(g.k===1)f.sp=100;else f.buff=8;this.ev.push(["i",g.k,r2(f.x),r2(f.y),r2(f.z)])}this.it.splice(i,1)}}}
snap(){const m={t:"snap",f:this.F.map(f=>[r2(f.x),r2(f.y),r2(f.z),r2(f.face),f.st,r2(f.t),r2(f.dur),f.kind,r2(f.walk),f.blk?1:0,Math.max(0,Math.round(f.hp)),Math.round(f.sp),f.ko?1:0,r2(f.out)]),ev:this.ev,it:this.it.map(g=>[r2(g.x),r2(g.z),g.k])};this.ev=[];return m}
}

/* ================= WEBSOCKET MÍNIMO ================= */
const conns=new Set();
function frame(s){const p=Buffer.from(s),n=p.length;let h;if(n<126)h=Buffer.from([0x81,n]);else{h=Buffer.alloc(4);h[0]=0x81;h[1]=126;h.writeUInt16BE(n,2)}return Buffer.concat([h,p])}
const send=(c,o)=>{if(c&&c.sock&&!c.sock.destroyed&&c.sock.writable)try{c.sock.write(frame(JSON.stringify(o)))}catch(e){}};
function wsUp(q,sock){const k=q.headers["sec-websocket-key"];if(!k){sock.destroy();return}
sock.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: "+crypto.createHash("sha1").update(k+"258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64")+"\r\n\r\n");
sock.setNoDelay(true);const c={sock,buf:Buffer.alloc(0),seen:Date.now(),p:null,n:0,sec:0};conns.add(c);
sock.on("data",d=>{c.seen=Date.now();c.buf=Buffer.concat([c.buf,d]);parse(c)});
const gone=()=>{conns.delete(c);const p=c.p;if(p&&p.c===c){p.c=null;p.dcAt=Date.now();onDrop(p)}};
sock.on("close",gone);sock.on("error",()=>{sock.destroy()})}
function parse(c){while(c.buf.length>=2){const b=c.buf,op=b[0]&15;let len=b[1]&127,off=2;
if(len===126){if(b.length<4)return;len=b.readUInt16BE(2);off=4}else if(len===127){c.sock.destroy();return}
if(len>4096){c.sock.destroy();return}const mk=b[1]&128;if(mk)off+=4;if(b.length<off+len)return;
let p=Buffer.from(b.slice(off,off+len));if(mk){const m=b.slice(off-4,off);for(let i=0;i<p.length;i++)p[i]^=m[i&3]}
c.buf=b.slice(off+len);
if(op===8){c.sock.end();return}if(op===9){c.sock.write(Buffer.from([0x8A,0]));continue}
if(op===1){const s=Math.floor(Date.now()/1000);if(c.sec!==s){c.sec=s;c.n=0}if(++c.n>120){c.sock.destroy();return}onMsg(c,p.toString())}}}

/* ================= JOGADORES, SALAS, FILA ================= */
const players=new Map(),rooms=new Map(),queues={1:[],2:[],4:[],f:[]};
const clean=s=>String(s||"").replace(/[^\p{L}\p{N} _.-]/gu,"").trim().slice(0,12)||"Jogador";
function code(){const A="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";let s;do{s="";for(let i=0;i<5;i++)s+=A[(Math.random()*A.length)|0]}while(rooms.has(s));return s}
function mkRoom(mode){const r={code:code(),mode,ps:[],host:null,state:"lobby",match:null,closeAt:0};rooms.set(r.code,r);return r}
function lobby(r){const pl=r.ps.map((p,i)=>({name:p.name,team:r.mode==="f"?i:i%2,host:p===r.host}));for(const p of r.ps)send(p.c,{t:"lobby",code:r.code,mode:r.mode,host:p===r.host,players:pl})}
function dq(p){for(const m in queues)queues[m]=queues[m].filter(x=>x!==p);p.q=0}
function leave(p){dq(p);const r=p.room;if(!r)return;
if(r.state==="lobby"){r.ps=r.ps.filter(x=>x!==p);p.room=null;if(!r.ps.length)rooms.delete(r.code);else{if(r.host===p)r.host=r.ps[0];lobby(r)}}
else{p.left=true;p.room=null;const f=r.match&&r.match.F[p.mi];if(f)f.auto=true}}
function startRoom(r){const n=r.mode,slots=[];
if(n==="f"){for(let k=0;k<6;k++){const p=r.ps[k];slots.push({team:k,p:p||null,name:p?p.name:"CPU "+(k+1),cu:p?p.cu:rcu()})}}
else for(let t=0;t<2;t++){const hs=r.ps.filter((_,i)=>i%2===t);for(let k=0;k<n;k++){const p=hs[k];slots.push({team:t,p:p||null,name:p?p.name:"CPU "+(t?"B":"A")+(k+1),cu:p?p.cu:rcu()})}}
r.ar=r.host?r.host.ar|0:0;r.state="play";const m=r.match=new Match(n,slots);m.F.forEach((f,i)=>{if(f.p){f.p.mi=i;f.p.left=false}});r.ps.forEach(p=>sendStart(p,r))}
function sendStart(p,r){const m=r.match,f=m.F[p.mi];send(p.c,{t:"start",ar:r.ar|0,you:p.mi,team:f.team,mode:r.mode,fs:m.F.map(o=>({team:o.team,name:o.name,cu:o.cu,bot:o.bot}))})}
function onDrop(p){dq(p);const r=p.room;if(r&&r.state==="lobby")leave(p)}
function hello(c,m){const tok=String(m.token||"").slice(0,40);if(!tok){c.sock.destroy();return}let p=players.get(tok);
if(!p){p={tok,name:"",cu:[1,0,0,0,0,0,0],ar:0,c:null,room:null,mi:-1,q:0,dcAt:0,left:false,seen:0};players.set(tok,p)}
if(p.c&&p.c!==c){const o=p.c;p.c=null;o.p=null;o.sock.destroy()}
p.c=c;c.p=p;p.name=clean(m.name);p.cu=cleanCu(m.cu);p.ar=clamp(+m.ar|0,0,7);p.seen=Date.now();send(c,{t:"welcome"});
const r=p.room;if(r&&!p.left){if(r.state==="lobby")lobby(r);else if(r.match){p.dcAt=0;const f=r.match.F[p.mi];if(r.match.win>=0)send(c,{t:"end",win:r.match.win});else{if(f)f.auto=false;sendStart(p,r)}}}}
function onMsg(c,txt){let m;try{m=JSON.parse(txt)}catch(e){return}if(!m||typeof m!=="object")return;
if(m.t==="hello"){hello(c,m);return}const p=c.p;if(!p)return;
switch(m.t){
case"in":{const r=p.room;if(!r||!r.match)return;const f=r.match.F[p.mi];if(!f||!hum(f))return;const x=+m.x,z=+m.z;f.mx=isFinite(x)?clamp(x,-1,1):0;f.mz=isFinite(z)?clamp(z,-1,1):0;f.bi=m.b?1:0;break}
case"act":{const r=p.room;if(!r||!r.match)return;const f=r.match.F[p.mi];if(!f||!hum(f)||!["p","k","g","s","d","e"].includes(m.k)||f.q.length>=3)return;f.q.push(m.k);break}
case"ping":send(c,{t:"pong",ts:m.ts});break;
case"rank":send(c,{t:"rank",list:Object.values(RANK).sort((a,b)=>b[1]-a[1]).slice(0,20).map(r=>[r[0],r[1],r[2],r[3]])});break;
case"queue":{const mode=m.mode==="f"?"f":+m.mode;if(!queues[mode])return;leave(p);p.q=Date.now();queues[mode].push(p);qUpd(mode);break}
case"unqueue":dq(p);break;
case"create":{const mode=m.mode==="f"?"f":+m.mode;if(!queues[mode])return;leave(p);const r=mkRoom(mode);r.ps.push(p);r.host=p;p.room=r;p.left=false;lobby(r);break}
case"join":{const r=rooms.get(String(m.code||"").toUpperCase().slice(0,5));if(!r||r.state!=="lobby"){send(c,{t:"err",m:"Sala não encontrada ou já iniciada"});return}
if(r.ps.includes(p)){lobby(r);return}if(r.ps.length>=need(r.mode)){send(c,{t:"err",m:"Sala cheia"});return}leave(p);r.ps.push(p);p.room=r;p.left=false;lobby(r);break}
case"startroom":{const r=p.room;if(r&&r.state==="lobby"&&r.host===p)startRoom(r);break}
case"leave":leave(p);break}}
function qUpd(mode){const q=queues[mode],nd=need(mode);
if(q.length>=nd){const g=q.splice(0,nd),r=mkRoom(mode);g.forEach(p=>{p.q=0;p.room=r;p.left=false;r.ps.push(p)});r.host=g[0];startRoom(r);return}
for(const p of q)send(p.c,{t:"q",mode,n:q.length,need:nd})}
setInterval(()=>{for(const mode of[1,2,4,"f"]){const q=queues[mode];if(FILL&&q.length&&Date.now()-q[0].q>20000){const g=q.splice(0,need(mode)),r=mkRoom(mode);g.forEach(p=>{p.q=0;p.room=r;p.left=false;r.ps.push(p)});r.host=g[0];startRoom(r)}else qUpd(mode)}
const now=Date.now();for(const c of conns){if(now-c.seen>45000)c.sock.destroy();else try{c.sock.write(Buffer.from([0x89,0]))}catch(e){}}
for(const[k,p]of players)if(!p.c&&!p.room&&now-p.dcAt>600000)players.delete(k)},1000);

/* ================= LOOP DAS PARTIDAS ================= */
let last=Date.now();
setInterval(()=>{const now=Date.now(),dt=Math.min(.1,(now-last)/1000);last=now;
for(const[k,r]of rooms){if(r.state!=="play")continue;const m=r.match;
const live=r.ps.filter(p=>p.room===r&&!p.left&&(p.c||now-p.dcAt<60000));
if(!m.ended&&!live.length){rooms.delete(k);r.ps.forEach(p=>{if(p.room===r)p.room=null});continue}
m.tick(dt);const s=m.snap();for(const p of r.ps)if(p.room===r&&p.c)send(p.c,s);
if(m.win>=0&&!m.ended){m.ended=true;r.closeAt=now+5000;
for(const f of m.F)if(f.p){const p=f.p,w=f.team===m.win,e=RANK[p.tok]||(RANK[p.tok]=[p.name,0,0,0]);e[0]=p.name;e[1]=Math.max(0,e[1]+(w?25:-15));w?e[2]++:e[3]++;send(p.c,{t:"end",win:m.win})}saveRank()}
if(m.ended&&now>r.closeAt){r.ps.forEach(p=>{if(p.room===r){p.room=null;p.mi=-1}});rooms.delete(k)}}},TICK);

/* ================= HTTP ================= */
http.createServer((q,s)=>{if(q.url==="/health"){s.end("ok");return}
fs.readFile(path.join(__dirname,"index.html"),(e,d)=>{if(e){s.writeHead(404);s.end("index.html nao encontrado");return}s.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});s.end(d)})})
.on("upgrade",wsUp).listen(PORT,()=>console.log("Ring Legends online na porta "+PORT));
