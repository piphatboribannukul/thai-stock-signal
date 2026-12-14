/* แกนคำนวณ ใช้ร่วมกันทั้งหน้าเว็บและตัวดึงราคา */
/* ส่วนคำนวณล้วน ไม่แตะหน้าเว็บ */
var Core=(function(){
"use strict";
function fill(n){return new Array(n).fill(null);}
function sma(a,n){var o=fill(a.length),s=0;for(var i=0;i<a.length;i++){s+=a[i];if(i>=n)s-=a[i-n];if(i>=n-1)o[i]=s/n;}return o;}
function sd(a,n){var o=fill(a.length);for(var i=n-1;i<a.length;i++){var m=0,j;for(j=i-n+1;j<=i;j++)m+=a[j];m/=n;var v=0;for(j=i-n+1;j<=i;j++)v+=(a[j]-m)*(a[j]-m);o[i]=Math.sqrt(v/n);}return o;}
function ema(a,n){var o=fill(a.length),k=2/(n+1),s=0,c=0,prev=null;for(var i=0;i<a.length;i++){var v=a[i];if(v==null)continue;if(prev===null){s+=v;c++;if(c===n){prev=s/n;o[i]=prev;}}else{prev=v*k+prev*(1-k);o[i]=prev;}}return o;}
function rsi(c,n){var o=fill(c.length),g=0,l=0;for(var i=1;i<c.length;i++){var d=c[i]-c[i-1],up=d>0?d:0,dn=d<0?-d:0;if(i<=n){g+=up;l+=dn;if(i===n){g/=n;l/=n;o[i]=l===0?100:100-100/(1+g/l);}}else{g=(g*(n-1)+up)/n;l=(l*(n-1)+dn)/n;o[i]=l===0?100:100-100/(1+g/l);}}return o;}
function tr(h,l,c,i){return Math.max(h[i]-l[i],Math.abs(h[i]-c[i-1]),Math.abs(l[i]-c[i-1]));}
function atr(h,l,c,n){var o=fill(c.length),a=0;for(var i=1;i<c.length;i++){var t=tr(h,l,c,i);if(i<=n){a+=t;if(i===n){a/=n;o[i]=a;}}else{a=(a*(n-1)+t)/n;o[i]=a;}}return o;}
function adx(h,l,c,n){var N=c.length,A=fill(N),P=fill(N),M=fill(N),trS=0,pS=0,mS=0,dxS=0,av=null,cnt=0;
  for(var i=1;i<N;i++){var up=h[i]-h[i-1],dn=l[i-1]-l[i],p=(up>dn&&up>0)?up:0,m=(dn>up&&dn>0)?dn:0,t=tr(h,l,c,i);
    if(i<=n){trS+=t;pS+=p;mS+=m;if(i<n)continue;}else{trS=trS-trS/n+t;pS=pS-pS/n+p;mS=mS-mS/n+m;}
    var pd=trS?100*pS/trS:0,md=trS?100*mS/trS:0;P[i]=pd;M[i]=md;var dx=(pd+md)?100*Math.abs(pd-md)/(pd+md):0;cnt++;
    if(cnt<=n){dxS+=dx;if(cnt===n){av=dxS/n;A[i]=av;}}else{av=(av*(n-1)+dx)/n;A[i]=av;}}
  return {adx:A,pdi:P,mdi:M};}
function prevExt(a,n,isMax){var o=fill(a.length);for(var i=n;i<a.length;i++){var e=a[i-1];for(var j=i-n;j<i-1;j++){if(isMax?a[j]>e:a[j]<e)e=a[j];}o[i]=e;}return o;}

function obv(c,v){var o=new Array(c.length),s=0;o[0]=0;for(var i=1;i<c.length;i++){if(c[i]>c[i-1])s+=v[i];else if(c[i]<c[i-1])s-=v[i];o[i]=s;}return o;}
function cmf(h,l,c,v,n){var o=fill(c.length);for(var i=n-1;i<c.length;i++){var a=0,b=0;for(var j=i-n+1;j<=i;j++){var r=h[j]-l[j],m=r>0?((c[j]-l[j])-(h[j]-c[j]))/r:0;a+=m*v[j];b+=v[j];}o[i]=b>0?a/b:0;}return o;}
function indicators(rows){var n=rows.length,o=[],h=[],l=[],c=[],d=[],v=[];
  for(var i=0;i<n;i++){d.push(rows[i][0]);o.push(rows[i][1]);h.push(rows[i][2]);l.push(rows[i][3]);c.push(rows[i][4]);v.push(rows[i][5]||0);}
  var e12=ema(c,12),e26=ema(c,26),macd=fill(n);for(i=0;i<n;i++)if(e12[i]!=null&&e26[i]!=null)macd[i]=e12[i]-e26[i];
  var sig=ema(macd,9),hist=fill(n);for(i=0;i<n;i++)if(macd[i]!=null&&sig[i]!=null)hist[i]=macd[i]-sig[i];
  var mid=sma(c,20),dev=sd(c,20),bbU=fill(n),bbL=fill(n);for(i=0;i<n;i++)if(mid[i]!=null){bbU[i]=mid[i]+2*dev[i];bbL[i]=mid[i]-2*dev[i];}
  var dm=adx(h,l,c,14),ob=obv(c,v);
  return {n:n,d:d,o:o,h:h,l:l,c:c,v:v,obv:ob,obvMa:ema(ob,20),cmf:cmf(h,l,c,v,20),ema50:ema(c,50),ema200:ema(c,200),macd:macd,sig:sig,hist:hist,rsi:rsi(c,14),atr:atr(h,l,c,22),adx:dm.adx,pdi:dm.pdi,mdi:dm.mdi,bbU:bbU,bbL:bbL,hi55:prevExt(h,55,true),lo20:prevExt(l,20,false)};}

/* want[i] = อยากถือหุ้นหลังปิดวัน i ; ซื้อขายจริงที่ราคาเปิดวัน i+1 */
function simulate(X,want,start,cost){var n=X.n,cash=1,sh=0,inPos=false,eIdx=0,ePx=0,trades=[],curve=fill(n),held=new Array(n).fill(false),buys=[],sells=[],days=0;
  for(var i=start;i<n;i++){
    if(i>start){
      if(want[i-1]&&!inPos){ePx=X.o[i];sh=cash/(ePx*(1+cost));cash=0;inPos=true;eIdx=i;buys.push(i);}
      else if(!want[i-1]&&inPos){var px=X.o[i];cash=sh*px*(1-cost);trades.push({ei:eIdx,xi:i,ep:ePx,xp:px,ret:px*(1-cost)/(ePx*(1+cost))-1,open:false});sh=0;inPos=false;sells.push(i);}
    }
    held[i]=inPos;if(inPos)days++;curve[i]=inPos?sh*X.c[i]:cash;
  }
  var openTrade=null;if(inPos){openTrade={ei:eIdx,xi:n-1,ep:ePx,xp:X.c[n-1],ret:X.c[n-1]/(ePx*(1+cost))-1,open:true};}
  var peak=curve[start],dd=0;for(i=start;i<n;i++){if(curve[i]>peak)peak=curve[i];var x=curve[i]/peak-1;if(x<dd)dd=x;}
  var wins=trades.filter(function(t){return t.ret>0;}),loss=trades.filter(function(t){return t.ret<=0;});
  function avg(a){return a.length?a.reduce(function(s,t){return s+t.ret;},0)/a.length:null;}
  return {trades:trades,openTrade:openTrade,curve:curve,held:held,buys:buys,sells:sells,
    stats:{n:trades.length,wins:wins.length,winRate:trades.length?wins.length/trades.length:null,avgWin:avg(wins),avgLoss:avg(loss),total:curve[n-1]-1,maxDD:dd,exposure:days/Math.max(1,n-start)}};}

function compositeWant(X,start){var n=X.n,want=new Array(n).fill(false),stop=fill(n),score=fill(n),why=fill(n),conds=fill(n),holding=false,hh=0,st=0;
  for(var i=start;i<n;i++){
    var k=[X.c[i]>X.ema200[i],X.ema50[i]>X.ema200[i],X.macd[i]>X.sig[i],X.rsi[i]>50,X.adx[i]>20&&X.pdi[i]>X.mdi[i]];
    var s=0;for(var j=0;j<5;j++)if(k[j])s++;score[i]=s;conds[i]=k;
    if(!holding){if(s>=4&&k[0]){holding=true;hh=X.h[i];st=hh-3*X.atr[i];}}
    else{if(X.h[i]>hh)hh=X.h[i];var ns=hh-3*X.atr[i];if(ns>st)st=ns;if(s<=2){holding=false;why[i]="score";}else if(X.c[i]<st){holding=false;why[i]="stop";}}
    want[i]=holding;stop[i]=holding?st:null;}
  return {want:want,stop:stop,score:score,why:why,conds:conds};}

function simpleWant(X,start,enter,exit){var want=new Array(X.n).fill(false),hold=false;for(var i=start;i<X.n;i++){if(!hold){if(enter(i))hold=true;}else if(exit(i))hold=false;want[i]=hold;}return want;}

/* คะแนนแรงส่ง: สูตรที่คิดเอง น้ำหนักตั้งไว้ล่วงหน้า ไม่ได้ปรับตามหุ้นตัวใด */
function cl(x){return x<0?0:x>1?1:x;}
function thrust(X){var n=X.n,sc=fill(n),parts=fill(n),a10=atr(X.h,X.l,X.c,10),a60=atr(X.h,X.l,X.c,60),j;
  for(var i=121;i<n;i++){
    var hh=0;for(j=Math.max(0,i-249);j<=i;j++)if(X.h[j]>hh)hh=X.h[j];
    var p1=cl((X.c[i]/hh-0.80)/0.20),p2=cl((X.c[i-20]/X.c[i-120]-1+0.05)/0.35);
    var den=0;for(j=i-29;j<=i;j++)den+=Math.abs(X.c[j]-X.c[j-1]);var p3=cl((den?(X.c[i]-X.c[i-30])/den:0)/0.4);
    var uv=0,tv=0;for(j=i-19;j<=i;j++){tv+=X.v[j];if(X.c[j]>X.c[j-1])uv+=X.v[j];}var p4=tv>0?cl((uv/tv-0.4)/0.3):0.5;
    var p5=(a10[i]!=null&&a60[i]>0)?cl((1.3-a10[i]/a60[i])/0.6):0.5;
    parts[i]=[p1,p2,p3,p4,p5];sc[i]=30*p1+25*p2+20*p3+15*p4+10*p5;}
  return {score:sc,parts:parts};}
function thrustWant(X,start,sc){var n=X.n,want=new Array(n).fill(false),stop=fill(n),holding=false,hh=0,st=0;
  for(var i=start;i<n;i++){var s=sc[i];if(s==null)continue;
    if(!holding){if(s>=70){holding=true;hh=X.h[i];st=hh-3*X.atr[i];}}
    else{if(X.h[i]>hh)hh=X.h[i];var ns=hh-3*X.atr[i];if(ns>st)st=ns;if(s<45||X.c[i]<st)holding=false;}
    want[i]=holding;stop[i]=holding?st:null;}
  return {want:want,stop:stop};}
function stateOf(want,S,L){if(want[L]){var rs=L;while(rs>S&&want[rs-1])rs--;return (L-rs<=2)?"buy":"hold";}var lt=L;while(lt>=S&&!want[lt])lt--;return (lt>=S&&L-lt<=3)?"sell":"wait";}
var MIN_BARS=230,START=200;
function analyze(rows,cost){
  if(!rows||rows.length<MIN_BARS)return {error:"ข้อมูลมี "+(rows?rows.length:0)+" วัน ต้องมีอย่างน้อย "+MIN_BARS+" วันทำการ"};
  var X=indicators(rows),n=X.n,S=START,cw=compositeWant(X,S),comp=simulate(X,cw.want,S,cost);
  var all=new Array(n).fill(true),bh=simulate(X,all,S,cost);
  var th=thrust(X),tw=thrustWant(X,S,th.score),thr=simulate(X,tw.want,S,cost);
  var rows2=[
    {key:"comp",name:"ระบบรวม 5 เงื่อนไข",r:comp},
    {key:"thr",name:"คะแนนแรงส่ง (สูตรของเรา)",r:thr},
    {key:"ema",name:"EMA50 ตัด EMA200",r:simulate(X,simpleWant(X,S,function(i){return X.ema50[i]>X.ema200[i];},function(i){return X.ema50[i]<=X.ema200[i];}),S,cost)},
    {key:"macd",name:"MACD ตัดเส้นสัญญาณ",r:simulate(X,simpleWant(X,S,function(i){return X.macd[i]>X.sig[i];},function(i){return X.macd[i]<=X.sig[i];}),S,cost)},
    {key:"obv",name:"OBV เหนือค่าเฉลี่ย 20 วัน",r:simulate(X,simpleWant(X,S,function(i){return X.obv[i]>X.obvMa[i];},function(i){return X.obv[i]<=X.obvMa[i];}),S,cost)},
    {key:"don",name:"ทะลุสูงสุด 55 วัน ขายหลุดต่ำสุด 20 วัน",r:simulate(X,simpleWant(X,S,function(i){return X.c[i]>X.hi55[i];},function(i){return X.c[i]<X.lo20[i];}),S,cost)},
    {key:"rsi",name:"RSI ซื้อต่ำกว่า 30 ขายเกิน 70",r:simulate(X,simpleWant(X,S,function(i){return X.rsi[i]<30;},function(i){return X.rsi[i]>70;}),S,cost)},
    {key:"bb",name:"Bollinger ซื้อกรอบล่าง ขายกรอบบน",r:simulate(X,simpleWant(X,S,function(i){return X.c[i]<X.bbL[i];},function(i){return X.c[i]>X.bbU[i];}),S,cost)},
    {key:"bh",name:"ซื้อแล้วถือ",r:bh}];
  var L=n-1,state,since=null,reason=null;
  if(cw.want[L]){var rs=L;while(rs>S&&cw.want[rs-1])rs--;since=rs;state=(L-rs<=2)?"buy":"hold";}
  else{var lt=L;while(lt>=S&&!cw.want[lt])lt--;if(lt>=S&&L-lt<=3){state="sell";since=lt+1;reason=cw.why[lt+1];}else state="wait";}
  var obvUp=X.obv[L]>X.obvMa[L],cm=X.cmf[L],hasVol=X.v[L]>0||X.v[L-1]>0;
  return {vol:{obvUp:obvUp,cmf:cm,has:hasVol,label:!hasVol?"none":(obvUp&&cm>0.05)?"in":(!obvUp&&cm<-0.05)?"out":"mixed"},X:X,start:S,mid:S+Math.floor((n-S)/2),thrust:{want:tw.want,scores:th.score,score:th.score[n-1],parts:th.parts[n-1],state:stateOf(tw.want,S,n-1),stop:tw.stop[n-1],r:thr},comp:comp,cw:cw,bh:bh,table:rows2,state:state,since:since,reason:reason,
    last:{i:L,date:X.d[L],close:X.c[L],prev:X.c[L-1],score:cw.score[L],conds:cw.conds[L],stop:cw.stop[L],initStop:X.h[L]-3*X.atr[L],atr:X.atr[L]}};}

/* ---------- สัญญาณย่อยสำหรับวิจัยและคัดหุ้น: true เฉพาะวันที่เงื่อนไขเพิ่งเกิด ใช้ข้อมูลถึงวันนั้นเท่านั้น ---------- */
var SIG_START=260;
function fresh(cond,n){var e=new Array(n).fill(false);for(var i=SIG_START;i<n;i++)e[i]=!!cond[i]&&!cond[i-1];return e;}
function signals(a){var X=a.X,n=X.n,i,j,B={},S={};
  var hi250=prevExt(X.h,250,true),volMa=sma(X.v,20),rsi2=rsi(X.c,2),obvHi=prevExt(X.obv,60,true),lo20=X.lo20,mid=sma(X.c,20);
  var bw=fill(n);for(i=0;i<n;i++)if(mid[i])bw[i]=(X.bbU[i]-X.bbL[i])/mid[i];
  function arr(f){var o=new Array(n).fill(false);for(var k=SIG_START-1;k<n;k++)o[k]=!!f(k);return o;}
  B.comp=a.cw.want;B.thr=a.thrust.want;
  B.don55=arr(function(k){return X.c[k]>X.hi55[k];});
  B.hi52v=arr(function(k){return hi250[k]!=null&&X.c[k]>hi250[k]&&volMa[k]>0&&X.v[k]>1.5*volMa[k];});
  B.golden=arr(function(k){return X.ema50[k]>X.ema200[k];});
  B.macdup=arr(function(k){return X.macd[k]>X.sig[k]&&X.c[k]>X.ema200[k];});
  B.rsi2=arr(function(k){return X.c[k]>X.ema200[k]&&rsi2[k]!=null&&rsi2[k]<10;});
  B.obvhi=arr(function(k){return obvHi[k]!=null&&X.obv[k]>obvHi[k]&&X.c[k]>X.ema50[k];});
  B.squeeze=arr(function(k){var m5=Infinity,m120=Infinity;for(j=k-120;j<k;j++){if(bw[j]==null)return false;if(bw[j]<m120)m120=bw[j];if(j>=k-5&&bw[j]<m5)m5=bw[j];}return m5<=1.15*m120&&X.c[k]>X.bbU[k];});
  B.pull=arr(function(k){if(!(X.c[k]>X.ema200[k]&&X.ema50[k]>X.ema200[k]&&X.rsi[k]>=50))return false;for(j=k-10;j<k;j++)if(X.rsi[j]<40)return true;return false;});
  var lo250=prevExt(X.l,250,false),hi120=prevExt(X.h,120,true),hi20=prevExt(X.h,20,true),a10=atr(X.h,X.l,X.c,10),a60=atr(X.h,X.l,X.c,60);
  B.hi52=arr(function(k){return hi250[k]!=null&&X.c[k]>hi250[k];});
  B.hi52v25=arr(function(k){return hi250[k]!=null&&X.c[k]>hi250[k]&&volMa[k]>0&&X.v[k]>2.5*volMa[k];});
  B.hi120v=arr(function(k){return hi120[k]!=null&&X.c[k]>hi120[k]&&volMa[k]>0&&X.v[k]>1.5*volMa[k];});
  B.gapvol=arr(function(k){var r=X.h[k]-X.l[k];return X.c[k]/X.c[k-1]-1>=0.04&&volMa[k-1]>0&&X.v[k]>3*volMa[k-1]&&r>0&&(X.c[k]-X.l[k])/r>=0.75&&X.c[k]>X.ema50[k];});
  B.rsi14os=arr(function(k){return X.rsi[k]<30;});
  B.bblow=arr(function(k){return X.c[k]<X.bbL[k]&&X.c[k]>X.ema200[k];});
  B.dd3=arr(function(k){return X.c[k]<X.c[k-1]&&X.c[k-1]<X.c[k-2]&&X.c[k-2]<X.c[k-3]&&X.c[k]>X.ema200[k];});
  B.thr80=arr(function(k){return a.thrust.scores[k]>=80;});
  B.vcp=arr(function(k){return a10[k-1]!=null&&a60[k-1]>0&&a10[k-1]/a60[k-1]<0.75&&hi20[k]!=null&&X.c[k]>hi20[k]&&volMa[k-1]>0&&X.v[k]>1.5*volMa[k-1];});
  Object.keys(B).forEach(function(k){S[k]=fresh(B[k],n);});
  /* สัญญาณฝั่งขาย */
  var Q={};
  Q.x_stop=arr(function(k){return a.cw.why[k]==="stop";});
  Q.x_score=arr(function(k){return a.cw.why[k]==="score";});
  Q.x_ema50=arr(function(k){return X.c[k]<X.ema50[k];});
  Q.x_macd=arr(function(k){return X.macd[k]<X.sig[k];});
  Q.x_don20=arr(function(k){return lo20[k]!=null&&X.c[k]<lo20[k];});
  Q.x_lo52=arr(function(k){return lo250[k]!=null&&X.c[k]<lo250[k];});
  Q.x_ema200=arr(function(k){return X.c[k]<X.ema200[k];});
  Q.x_death=arr(function(k){return X.ema50[k]<X.ema200[k];});
  Q.x_dump=arr(function(k){return X.c[k]/X.c[k-1]-1<=-0.04&&volMa[k-1]>0&&X.v[k]>3*volMa[k-1];});
  Q.x_thr45=arr(function(k){return a.thrust.scores[k]!=null&&a.thrust.scores[k]<45&&a.thrust.scores[k-1]>=45;});
  Q.x_adx=arr(function(k){return X.mdi[k]>X.pdi[k]&&X.adx[k]>25;});
  Q.x_rsi70=arr(function(k){return X.rsi[k]<70&&X.rsi[k-1]>=70;});
  Object.keys(Q).forEach(function(k){S[k]=(k==="x_stop"||k==="x_score"||k==="x_rsi70"||k==="x_thr45"||k==="x_dump")?Q[k]:fresh(Q[k],n);});
  return {ev:S,now:B};}

/* ---------- อ่าน CSV ---------- */
var MON={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12,"มค":1,"กพ":2,"มีค":3,"เมย":4,"พค":5,"มิย":6,"กค":7,"สค":8,"กย":9,"ตค":10,"พย":11,"ธค":12,"มกราคม":1,"กุมภาพันธ์":2,"มีนาคม":3,"เมษายน":4,"พฤษภาคม":5,"มิถุนายน":6,"กรกฎาคม":7,"สิงหาคม":8,"กันยายน":9,"ตุลาคม":10,"พฤศจิกายน":11,"ธันวาคม":12};
function monOf(s){s=s.replace(/\./g,"").toLowerCase();if(MON[s])return MON[s];var e=s.slice(0,3);return MON[e]||0;}
function fixYear(y){if(y<100)y+=(y>=43?2500:2000);if(y>2400)y-=543;return y;}
function parseDate(s,monthFirst){s=String(s).trim().replace(/^"|"$/g,"").split(/[T ](?=\d{1,2}:)/)[0].trim();var m,y,mo,d;
  if(/^\d{9,10}$/.test(s)){var t=new Date(parseInt(s,10)*1000);return t.getUTCFullYear()*10000+(t.getUTCMonth()+1)*100+t.getUTCDate();}
  if((m=s.match(/^(\d{4})[-\/.]?(\d{2})[-\/.]?(\d{2})$/))){y=+m[1];mo=+m[2];d=+m[3];}
  else if((m=s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})$/))){y=+m[3];if(monthFirst){mo=+m[1];d=+m[2];}else{d=+m[1];mo=+m[2];}}
  else if((m=s.match(/^([^\d\s,]+)\s+(\d{1,2}),?\s+(\d{2,4})$/))){mo=monOf(m[1]);d=+m[2];y=+m[3];}
  else if((m=s.match(/^(\d{1,2})[\s\-]+([^\d\s,\-]+)[\s\-]+(\d{2,4})$/))){d=+m[1];mo=monOf(m[2]);y=+m[3];}
  else return null;
  y=fixYear(y);if(!(y>1950&&y<2100&&mo>=1&&mo<=12&&d>=1&&d<=31))return null;return y*10000+mo*100+d;}
function splitLine(line,dl){var out=[],cur="",q=false;for(var i=0;i<line.length;i++){var ch=line[i];if(q){if(ch==='"'){if(line[i+1]==='"'){cur+='"';i++;}else q=false;}else cur+=ch;}else if(ch==='"')q=true;else if(ch===dl){out.push(cur);cur="";}else cur+=ch;}out.push(cur);return out.map(function(s){return s.trim();});}
function num(s){if(s==null)return NaN;s=String(s).replace(/[,\s"%]/g,"");if(s===""||s==="-")return NaN;var m=1,t=s.slice(-1).toUpperCase();if(t==="K"){m=1e3;s=s.slice(0,-1);}else if(t==="M"){m=1e6;s=s.slice(0,-1);}else if(t==="B"){m=1e9;s=s.slice(0,-1);}var v=parseFloat(s);return isFinite(v)?v*m:NaN;}
function parseCSV(text){
  var lines=String(text).replace(/^﻿/,"").split(/\r?\n/).filter(function(x){return x.trim()!=="";});
  if(lines.length<2)return {rows:[],error:"ไม่พบข้อมูล"};
  var f=lines[0],dl=(f.split("\t").length>2)?"\t":(f.split(";").length>f.split(",").length?";":",");
  var head=splitLine(f,dl).map(function(x){return x.toLowerCase().replace(/[<>"]/g,"").trim();});
  var col={d:-1,o:-1,h:-1,l:-1,c:-1,v:-1},hasHead=parseDate(head[0],false)===null;
  if(hasHead){head.forEach(function(x,i){
      if(col.d<0&&/^(date|time|datetime|timestamp|วันที่|วัน$)/.test(x))col.d=i;
      else if(col.o<0&&/^(open|เปิด|ราคาเปิด)/.test(x))col.o=i;
      else if(col.h<0&&/^(high|สูง|ราคาสูง)/.test(x))col.h=i;
      else if(col.l<0&&/^(low|ต่ำ|ราคาต่ำ)/.test(x))col.l=i;
      else if(col.c<0&&/^(close|ปิด|ราคาปิด|last|price|ล่าสุด)/.test(x))col.c=i;
      else if(col.v<0&&/^(vol|ปริมาณ)/.test(x))col.v=i;});
    if(col.c<0)head.forEach(function(x,i){if(col.c<0&&/adj/.test(x))col.c=i;});
    if(col.d<0||col.c<0)return {rows:[],error:"หาคอลัมน์วันที่หรือราคาปิดไม่เจอ หัวตารางต้องมี Date และ Close"};
  }else col={d:0,o:1,h:2,l:3,c:4,v:5};
  var body=lines.slice(hasHead?1:0).map(function(x){return splitLine(x,dl);});
  var mf=false,df=false;body.forEach(function(r){var m=String(r[col.d]||"").match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.]\d{2,4}/);if(m){if(+m[1]>12)df=true;if(+m[2]>12)mf=true;}});
  var monthFirst=mf&&!df,map={},skipped=0;
  body.forEach(function(r){var d=parseDate(r[col.d]||"",monthFirst),c=num(r[col.c]);if(d===null||!(c>0)){skipped++;return;}
    var o=col.o>=0?num(r[col.o]):NaN,h=col.h>=0?num(r[col.h]):NaN,l=col.l>=0?num(r[col.l]):NaN,v=col.v>=0?num(r[col.v]):0;
    if(!(o>0))o=c;if(!(h>0))h=Math.max(o,c);if(!(l>0))l=Math.min(o,c);h=Math.max(h,o,c);l=Math.min(l,o,c);map[d]=[d,o,h,l,c,isFinite(v)?v:0];});
  var rows=Object.keys(map).map(function(k){return map[k];}).sort(function(a,b){return a[0]-b[0];});
  return {rows:rows,skipped:skipped,error:rows.length?null:"อ่านแถวข้อมูลไม่ได้เลย ตรวจรูปแบบวันที่และตัวเลข"};}

/* ---------- ข้อมูลจำลองสำหรับลองใช้ ---------- */
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function gauss(r){var u=0;while(u===0)u=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*r());}
function sample(seed,p0,regimes,end){var r=rng(seed),total=regimes.reduce(function(s,x){return s+x[0];},0),dates=[],t=new Date(end.getTime());
  while(dates.length<total){var wd=t.getDay();if(wd!==0&&wd!==6)dates.push(t.getFullYear()*10000+(t.getMonth()+1)*100+t.getDate());t.setDate(t.getDate()-1);}
  dates.reverse();var rows=[],c=p0,k=0;
  regimes.forEach(function(g){for(var i=0;i<g[0];i++){var z=gauss(r),pc=c;c=c*Math.exp(g[1]+g[2]*z);var o=pc*Math.exp(0.3*g[2]*gauss(r)),h=Math.max(o,c)*(1+Math.abs(gauss(r))*g[2]*0.45),l=Math.min(o,c)*(1-Math.abs(gauss(r))*g[2]*0.45);
    var v=Math.round(8e6*(0.6+Math.abs(z))*Math.exp(0.35*gauss(r))/100)*100,f=function(x){return Math.round(x*100)/100;};rows.push([dates[k++],f(o),f(h),f(l),f(c),v]);}});
  return rows;}
function samples(now){var e=new Date(now.getFullYear(),now.getMonth(),now.getDate());e.setDate(e.getDate()-1);
  return [
    {symbol:"ตัวอย่าง A",name:"ขาขึ้นเป็นรอบ",src:"sample",rows:sample(11,24,[[200,.0003,.013],[140,.0016,.014],[70,-.0012,.016],[160,.0018,.014],[60,-.0008,.015],[130,.0012,.013]],e)},
    {symbol:"ตัวอย่าง B",name:"แกว่งออกข้าง",src:"sample",rows:sample(29,58,[[200,0,.012],[70,.0014,.013],[70,-.0015,.013],[70,.0013,.013],[70,-.0012,.013],[70,.0014,.013],[70,-.0014,.013],[70,.0010,.013],[70,-.0010,.013]],e)},
    {symbol:"ตัวอย่าง C",name:"ขาลงแล้วฟื้น",src:"sample",rows:sample(47,132,[[200,.0002,.014],[260,-.0015,.017],[80,0,.015],[220,.0017,.015]],e)}];}
return {signals:signals,SIG_START:SIG_START,analyze:analyze,parseCSV:parseCSV,parseDate:parseDate,samples:samples,indicators:indicators,MIN_BARS:MIN_BARS};
})();
if(typeof module!=="undefined")module.exports=Core;
