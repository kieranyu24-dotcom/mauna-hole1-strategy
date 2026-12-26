const $=id=>document.getElementById(id);
const state={az:-0.35,el:0.55,side:'right',pin:4,speedLocked:false};
const shapeCurve={straight:0,draw:-9,fade:9,hook:-18,slice:18};
const shapeName={straight:'스트레이트',draw:'드로우',fade:'페이드',hook:'훅',slice:'슬라이스'};
const sideName={left:'왼쪽',center:'중앙',right:'오른쪽'};
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
function erf(x){const s=x<0?-1:1;x=Math.abs(x);const t=1/(1+.3275911*x);return s*(1-((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-x*x)}
function survival(side,aim,shape,carry,disp){
  const curve=shapeCurve[shape];
  let align=0;
  if((shape==='fade'||shape==='slice')&&side==='right')align=4;
  if((shape==='draw'||shape==='hook')&&side==='left')align=4;
  if((shape==='fade'||shape==='slice')&&side==='left')align=-5;
  if((shape==='draw'||shape==='hook')&&side==='right')align=-5;
  const mean=aim+curve+(side==='left'?-2:side==='right'?2:0);
  const sd=Math.max(7,disp*(carry/215));
  const left=-24,right=27; // model fairway/survival window, right mound slightly safer
  const p=.5*(erf((right-mean)/(sd*Math.SQRT2))-erf((left-mean)/(sd*Math.SQRT2)));
  return clamp(Math.round(p*100+align),3,97);
}
function inputs(){return{shape:$('shape').value,aim:+$('aim').value,carry:+$('carry').value,disp:+$('disp').value}}
function updateTee(){
  const v=inputs();
  $('aimOut').textContent=(v.aim<0?'좌측 '+Math.abs(v.aim):v.aim>0?'우측 '+v.aim:'중앙')+'m';
  $('carryOut').textContent=v.carry+'m';$('dispOut').textContent='±'+v.disp+'m';
  const rates=['left','center','right'].map(s=>[s,survival(s,v.aim,v.shape,v.carry,v.disp)]);
  $('sideRates').innerHTML=rates.map(([s,r])=>`${sideName[s]} <b>${r}%</b>`).join(' · ');
  const cur=survival(state.side,v.aim,v.shape,v.carry,v.disp);
  $('survival').textContent=cur+'%';
  const remain=Math.max(35,325-v.carry-18);
  $('teeAdvice').textContent=`${shapeName[v.shape]} 기준 티박스 ${sideName[state.side]}에서 에이밍하면 생존율 ${cur}%, 세컨은 약 ${remain}m가 남는 모델입니다. 좌측 절벽보다 우측 둔덕 쪽 미스가 상대적으로 안전합니다.`;
  drawHole();
}
document.querySelectorAll('#teeSide button').forEach(b=>b.onclick=()=>{state.side=b.dataset.side;document.querySelectorAll('#teeSide button').forEach(x=>x.classList.toggle('on',x===b));updateTee()});
['shape','aim','carry','disp'].forEach(id=>$(id).addEventListener('input',updateTee));
$('bestBtn').onclick=()=>{
  const v=inputs();let best=null;
  for(const side of ['left','center','right'])for(let aim=-18;aim<=18;aim++){const r=survival(side,aim,v.shape,v.carry,v.disp);if(!best||r>best.r)best={side,aim,r}}
  state.side=best.side;$('aim').value=best.aim;
  document.querySelectorAll('#teeSide button').forEach(x=>x.classList.toggle('on',x.dataset.side===best.side));
  updateTee();
};
$('saveProfile').onclick=()=>{localStorage.setItem('mauna1_profile',JSON.stringify({...inputs(),side:state.side}));alert('내 샷 프로필을 이 브라우저에 저장했어요.')};
try{const p=JSON.parse(localStorage.getItem('mauna1_profile')||'null');if(p){$('shape').value=p.shape;$('aim').value=p.aim;$('carry').value=p.carry;$('disp').value=p.disp;state.side=p.side||'right';document.querySelectorAll('#teeSide button').forEach(x=>x.classList.toggle('on',x.dataset.side===state.side))}}catch(e){}

// 3D-ish canvas
function project(x,y,z,w,h){
  const ca=Math.cos(state.az),sa=Math.sin(state.az),ce=Math.cos(state.el),se=Math.sin(state.el);
  const rx=x*ca-y*sa, ry=x*sa+y*ca;
  const scale=Math.min(w/520,h/430);
  return [w/2+rx*scale, h*0.82-(ry*se+z*ce)*scale, ry];
}
function poly(ctx,pts,fill){ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
function drawHole(){
  const c=$('hole3d'),ctx=c.getContext('2d'),w=c.width,h=c.height;
  const grad=ctx.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#dce8cf');grad.addColorStop(1,'#9dbb91');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
  // deep forest valley/ridges, no blue
  poly(ctx,[project(-260,-40,-35,w,h),project(-70,360,-15,w,h),project(-260,420,-20,w,h)],'#173d28');
  poly(ctx,[project(260,-40,-30,w,h),project(80,360,-10,w,h),project(260,420,-18,w,h)],'#1d4a2f');
  // fairway strips downhill
  for(let i=0;i<12;i++){
    const y=i*28, z=28-i*2.6, half=42-i*.8;
    poly(ctx,[project(-half,y,z,w,h),project(half,y,z,w,h),project(half-1,y+29,z-2.6,w,h),project(-half+1,y+29,z-2.6,w,h)],i%2?'#69a95f':'#7cbb6d');
  }
  // tee pads
  [-18,0,18].forEach((x,i)=>{const p=project(x,-18,31,w,h);ctx.fillStyle=i===1?'#e8f3d8':'#cfe3bd';ctx.beginPath();ctx.ellipse(p[0],p[1],34,12,0,0,7);ctx.fill()});
  const sideX={left:-18,center:0,right:18}[state.side];
  let p=project(sideX,-18,34,w,h);ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(p[0],p[1],17,7,0,0,7);ctx.stroke();
  // green, fringe, bunkers, pin by 9-grid
  const g=project(0,352,0,w,h);ctx.fillStyle='#b9d9a8';ctx.beginPath();ctx.ellipse(g[0],g[1],92,34,0,0,7);ctx.fill();
  ctx.fillStyle='#8fca7d';ctx.beginPath();ctx.ellipse(g[0],g[1],72,26,0,0,7);ctx.fill();
  [[-78,18],[82,2],[-55,-24]].forEach(([dx,dy])=>{ctx.fillStyle='#e7d29a';ctx.beginPath();ctx.ellipse(g[0]+dx,g[1]+dy,24,10,0,0,7);ctx.fill()});
  const col=state.pin%3,row=Math.floor(state.pin/3);
  const pin=[g[0]+(col-1)*38,g[1]+(row-1)*13];
  ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(pin[0],pin[1]);ctx.lineTo(pin[0],pin[1]-48);ctx.stroke();
  ctx.fillStyle='#dc2626';ctx.beginPath();ctx.moveTo(pin[0],pin[1]-48);ctx.lineTo(pin[0]+24,pin[1]-40);ctx.lineTo(pin[0],pin[1]-32);ctx.fill();
  // shot trajectory with curve
  const v=inputs(),curve=shapeCurve[v.shape];
  ctx.strokeStyle='#fef08a';ctx.lineWidth=4;ctx.beginPath();
  for(let i=0;i<=40;i++){const t=i/40,y=-18+t*(v.carry*1.25),x=sideX+(v.aim-sideX)*t+curve*t*t,z=34+Math.sin(t*Math.PI)*58-t*34;const q=project(x,y,z,w,h);i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1])}
  ctx.stroke();
  const land=project(v.aim+curve,v.carry*1.25,4,w,h);
  ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(land[0],land[1],v.disp*1.5,13,0,0,7);ctx.stroke();
  ctx.fillStyle='#17351f';ctx.font='bold 20px system-ui';ctx.fillText('티박스',project(-55,-35,36,w,h)[0],project(-55,-35,36,w,h)[1]);
  ctx.fillText('그린',g[0]-18,g[1]+52);
}
document.querySelectorAll('#views button').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('#views button').forEach(x=>x.classList.toggle('on',x===b));
  if(b.dataset.view==='tee'){state.az=-.35;state.el=.55}
  if(b.dataset.view==='top'){state.az=0;state.el=1.25}
  if(b.dataset.view==='green'){state.az=2.8;state.el=.5}
  drawHole();
});
let drag=null;
$('hole3d').addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};e.target.setPointerCapture(e.pointerId)});
$('hole3d').addEventListener('pointermove',e=>{if(!drag)return;state.az+=(e.clientX-drag.x)*.008;state.el=clamp(state.el+(e.clientY-drag.y)*.006,.18,1.35);drag={x:e.clientX,y:e.clientY};drawHole()});
$('hole3d').addEventListener('pointerup',()=>drag=null);

// elevation profile, fixed scale
(function(){const c=$('profile'),x=c.getContext('2d');x.fillStyle='#f4f8ee';x.fillRect(0,0,c.width,c.height);
 x.strokeStyle='#b7c9ae';x.fillStyle='#40513f';x.font='14px system-ui';
 for(let m=0;m>=-30;m-=10){const y=55+(-m)*7;x.beginPath();x.moveTo(55,y);x.lineTo(670,y);x.stroke();x.fillText(m+'m',8,y+4)}
 x.strokeStyle='#2f7d45';x.lineWidth=4;x.beginPath();
 for(let i=0;i<=32;i++){const d=i*10,elev=-Math.min(24,d*.075)+Math.sin(d/55)*2;const px=55+d/325*610,py=55+(-elev)*7;i?x.lineTo(px,py):x.moveTo(px,py)}
 x.stroke();x.fillStyle='#17351f';x.fillText('티 0m',55,42);x.fillText('그린 325m · 모델 고도차 약 -24m',470,285);
})();

// pin grid
const pinNames=['뒤쪽 왼쪽','뒤쪽 중앙','뒤쪽 오른쪽','중앙 왼쪽','중앙','중앙 오른쪽','앞쪽 왼쪽','앞쪽 중앙','앞쪽 오른쪽'];
pinNames.forEach((n,i)=>{const b=document.createElement('button');b.textContent=n;b.onclick=()=>{state.pin=i;renderPin()};$('pinGrid').appendChild(b)});
function renderPin(){
  document.querySelectorAll('#pinGrid button').forEach((b,i)=>b.classList.toggle('on',i===state.pin));
  const warnings={0:'뒤왼쪽 벙커가 가까우니 핀보다 중앙 쪽에 떨어뜨리세요.',5:'오른쪽 벙커를 피하려면 그린 중앙 왼쪽이 안전합니다.',6:'앞왼쪽 벙커를 넘기려다 짧아지지 않게 한 클럽 여유를 보세요.'};
  $('approachAdvice').textContent=`핀 ${pinNames[state.pin]}: ${warnings[state.pin]||'핀을 직접 노리기보다 그린 중앙 넓은 쪽에 안착시키는 편이 안전합니다.'}`;
  drawHole();
}
renderPin();

// putting
function drawPutt(){
  const c=$('putt'),x=c.getContext('2d');x.fillStyle='#79b96f';x.fillRect(0,0,c.width,c.height);
  x.strokeStyle='#ffffff66';for(let i=0;i<7;i++){x.beginPath();x.moveTo(0,i*60);x.lineTo(c.width,i*60+35);x.stroke()}
  const hole=[500,150],ball=[150,285],aim=+$('puttAim').value,power=+$('puttPower').value,speed=+$('speed').value;
  x.fillStyle='#111';x.beginPath();x.arc(hole[0],hole[1],12,0,7);x.fill();
  x.fillStyle='#fff';x.beginPath();x.arc(ball[0],ball[1],11,0,7);x.fill();
  const endX=ball[0]+(hole[0]-ball[0])*power/100, endY=ball[1]+(hole[1]-ball[1])*power/100+aim;
  x.strokeStyle='#fef08a';x.lineWidth=4;x.beginPath();x.moveTo(ball[0],ball[1]);
  x.quadraticCurveTo(330,190+aim*.4,endX,endY);x.stroke();
  const dist=Math.hypot(endX-hole[0],endY-hole[1]);
  $('puttResult').textContent=dist<18?'홀인 판정':dist<55?'홀 근처에 멈추는 모델':'방향·세기를 더 맞춰보세요';
  $('speedOut').textContent=speed.toFixed(1)+' m/s';
  $('puttAimOut').textContent=aim+'cm';$('puttPowerOut').textContent=power+'%';
  $('speedState').textContent=state.speedLocked?'그린 속도 고정됨 — 추천 에임을 적용해도 바뀌지 않습니다.':'';
}
['speed','puttAim','puttPower'].forEach(id=>$(id).addEventListener('input',drawPutt));
$('recAim').onclick=()=>{state.speedLocked=true;$('speed').disabled=true;$('unlockSpeed').hidden=false;$('puttAim').value=-28;$('puttPower').value=100;drawPutt()};
$('unlockSpeed').onclick=()=>{state.speedLocked=false;$('speed').disabled=false;$('unlockSpeed').hidden=true;drawPutt()};
let pdrag=null;
$('putt').addEventListener('pointerdown',e=>{pdrag={x:e.clientX,y:e.clientY,a:+$('puttAim').value,p:+$('puttPower').value};e.target.setPointerCapture(e.pointerId)});
$('putt').addEventListener('pointermove',e=>{if(!pdrag)return;$('puttAim').value=clamp(pdrag.a+(e.clientX-pdrag.x)*.5,-60,60);$('puttPower').value=clamp(pdrag.p+(pdrag.y-e.clientY)*.4,50,150);drawPutt()});
$('putt').addEventListener('pointerup',()=>pdrag=null);
drawPutt();

// strategy popup
$('strategyBtn').onclick=()=>{
  const v=inputs();
  const driver=survival(state.side,v.aim,v.shape,v.carry,v.disp);
  const clubDown=survival(state.side,v.aim,v.shape,Math.max(150,v.carry-28),Math.max(8,v.disp-4));
  const remain=Math.max(35,325-(v.carry-28)-18);
  $('strategyBody').innerHTML=`
   <p><b>결론:</b> 화이트1 325m, 좁은 페어웨이와 좌우 OB가 있는 내리막 스타트 홀에서는 무리한 드라이버보다 한 클럽 줄여 페어웨이를 지키는 쪽이 유리한 모델입니다.</p>
   <table><tr><th>선택</th><th>생존율</th><th>남은 거리</th></tr>
   <tr><td>드라이버</td><td>${driver}%</td><td>약 ${Math.max(35,325-v.carry-18)}m</td></tr>
   <tr><td>한 클럽 줄이기</td><td>${clubDown}%</td><td>약 ${remain}m</td></tr></table>
   <h3>홀 읽기</h3><p>좌측 절벽보다 우측 둔덕 쪽 미스가 상대적으로 안전합니다. 자연 구질을 억지로 바꾸지 말고, 페이드는 티박스 오른쪽에서 좌측을 보고, 드로우는 왼쪽에서 우측을 보고 시작하세요.</p>
   <h3>실행 순서</h3><ol><li>구질에 맞는 티 위치 선택</li><li>안전한 쪽을 에이밍</li><li>세컨 거리보다 페어웨이 안착 우선</li><li>핀 옆 벙커를 피해 그린 중앙 공략</li></ol>
   <p>출처: <a href="https://www.golfdigest.com/story/tom-watson-shape-your-shots" target="_blank" rel="noreferrer">Golf Digest</a> · <a href="https://golf.com/instruction/driving/use-tee-box-position-to-your-advantage-play-smart/" target="_blank" rel="noreferrer">GOLF</a> · <a href="https://www.golfdigest.com/story/master-the-dogleg-tips-stay-ahead-of-the-curve" target="_blank" rel="noreferrer">Golf Digest 아마추어 전략</a></p>`;
  $('strategyDialog').showModal();
};
$('closeDialog').onclick=()=>$('strategyDialog').close();

// visits
function loadVisits(){try{return JSON.parse(localStorage.getItem('mauna1_visits')||'[]')}catch(e){return[]}}
function renderVisits(){
  const vs=loadVisits();
  $('visits').innerHTML=vs.map(v=>`<li>${v.date} · ${v.score}타${v.fairway?` · 페어웨이 ${v.fairway}%`:''}${v.memo?` · ${v.memo.replace(/[<>&"]/g,'')}`:''}</li>`).join('');
  $('visitSummary').textContent=vs.length?`기록 ${vs.length}회 · 평균 ${(vs.reduce((a,v)=>a+v.score,0)/vs.length).toFixed(1)}타`:'아직 방문 기록이 없습니다.';
}
$('visitForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);const vs=loadVisits();vs.unshift({date:f.get('date'),score:+f.get('score'),fairway:f.get('fairway'),memo:f.get('memo')});localStorage.setItem('mauna1_visits',JSON.stringify(vs));e.target.reset();renderVisits()};
renderVisits();updateTee();
