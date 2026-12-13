/* Forge — визуальные эффекты (только оформление, логику приложения не трогает). Версия для плавности. */
(function(){
'use strict';
var d=document,root=d.documentElement,B=d.body;
var RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
var FINE=matchMedia('(hover: hover) and (pointer: fine)').matches;
function q(s,r){return (r||d).querySelector(s)}

/* зерно (белые точки с разной прозрачностью, без режимов наложения) */
try{
  var nc=d.createElement('canvas');nc.width=128;nc.height=128;
  var nx0=nc.getContext('2d'),im=nx0.createImageData(128,128),k;
  for(k=0;k<im.data.length;k+=4){im.data[k]=255;im.data[k+1]=255;im.data[k+2]=255;im.data[k+3]=Math.random()*255|0}
  nx0.putImageData(im,0,0);
  root.style.setProperty('--noise','url('+nc.toDataURL('image/png')+')');
}catch(e){}

/* печатающаяся строка */
(function(){
  var el=q('#tw');if(!el)return;
  var ph=['решает задачи','ищет баги','ускоряет код','пишет тесты','запускает код онлайн'],pi=0,ci=0,del=false;
  if(RM){el.textContent=ph[0];return}
  function step(){
    var s=ph[pi],t=del?26:58;
    ci+=del?-1:1;el.textContent=s.slice(0,ci);
    if(!del&&ci===s.length){del=true;t=1700}
    else if(del&&ci===0){del=false;pi=(pi+1)%ph.length;t=380}
    setTimeout(step,t);
  }
  setTimeout(step,900);
})();

/* шапка: прогресс прокрутки и тень */
(function(){
  var hd=q('header'),wait=false;
  if(!hd)return;
  function upd(){
    wait=false;
    var h=root.scrollHeight-innerHeight;
    hd.style.setProperty('--sp',h>8?Math.min(1,scrollY/h).toFixed(4):'0');
    hd.classList.toggle('stuck',scrollY>8);
  }
  addEventListener('scroll',function(){if(!wait){wait=true;requestAnimationFrame(upd)}},{passive:true});
  addEventListener('resize',upd);
  upd();
})();

/* курсор: подсветка, параллакс, наклон карточек, магнитные кнопки */
(function(){
  if(!FINE||RM)return;
  var spot=q('.spot'),aur=q('.aurora');
  var mx=innerWidth/2,my=innerHeight/3,tx=mx,ty=my,nx=0,ny=0,cx=0,cy=0,raf=0;
  var GL='.ghost,.primary,.m,.ex button,.chips button,.ax button,#hl button,.ch button,.card,.cb,.box,.nk';
  function loop(){
    mx+=(tx-mx)*.14;my+=(ty-my)*.14;cx+=(nx-cx)*.06;cy+=(ny-cy)*.06;
    if(spot)spot.style.transform='translate3d('+(mx-300).toFixed(1)+'px,'+(my-300).toFixed(1)+'px,0)';
    if(aur){aur.style.setProperty('--px',cx.toFixed(3));aur.style.setProperty('--py',cy.toFixed(3))}
    if(Math.abs(tx-mx)>.3||Math.abs(ty-my)>.3||Math.abs(nx-cx)>.002||Math.abs(ny-cy)>.002)raf=requestAnimationFrame(loop);
    else raf=0;
  }
  function glow(e){
    var t=e.target&&e.target.closest?e.target.closest(GL):null;
    if(!t)return;
    var r=t.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    t.style.setProperty('--mx',x.toFixed(1)+'px');t.style.setProperty('--my',y.toFixed(1)+'px');
    if(t.parentNode&&t.parentNode.id==='ex'){
      t.style.setProperty('--ry',((x/r.width-.5)*12).toFixed(2)+'deg');
      t.style.setProperty('--rx',((.5-y/r.height)*10).toFixed(2)+'deg');
    }
    if(t.id==='go'||t.id==='fs'){
      t.style.setProperty('--mgx',((x-r.width/2)*.18).toFixed(1)+'px');
      t.style.setProperty('--mgy',((y-r.height/2)*.3).toFixed(1)+'px');
    }
  }
  d.addEventListener('pointermove',function(e){
    tx=e.clientX;ty=e.clientY;nx=(tx/innerWidth-.5)*2;ny=(ty/innerHeight-.5)*2;
    B.classList.add('sp-on');glow(e);
    if(!raf)raf=requestAnimationFrame(loop);
  },{passive:true});
  d.addEventListener('pointerout',function(e){
    var t=e.target&&e.target.closest?e.target.closest('#ex button,#go,#fs'):null;
    if(!t||t.contains(e.relatedTarget))return;
    t.style.setProperty('--rx','0deg');t.style.setProperty('--ry','0deg');
    t.style.setProperty('--mgx','0px');t.style.setProperty('--mgy','0px');
  });
})();

/* режимы: скользящая «таблетка» и подпись в окне ввода */
(function(){
  var md=q('#modes'),bt=q('#bt');
  if(!md)return;
  var ind=d.createElement('i');ind.className='mi';ind.setAttribute('aria-hidden','true');
  md.insertBefore(ind,md.firstChild);md.classList.add('has-mi');
  function place(instant){
    var on=q('.m.on',md);if(!on)return;
    if(instant)ind.style.transition='none';
    ind.style.width=on.offsetWidth+'px';ind.style.height=on.offsetHeight+'px';
    ind.style.transform='translate('+on.offsetLeft+'px,'+on.offsetTop+'px)';
    if(instant){void ind.offsetWidth;ind.style.transition=''}
    if(bt&&bt.textContent!==on.textContent){
      bt.textContent=on.textContent;
      if(!RM){bt.classList.remove('sw');void bt.offsetWidth;bt.classList.add('sw')}
    }
  }
  new MutationObserver(function(){place(false)}).observe(md,{attributes:true,attributeFilter:['class'],subtree:true});
  addEventListener('resize',function(){place(true)});
  place(true);
  if(d.fonts&&d.fonts.ready)d.fonts.ready.then(function(){place(true)});
})();

/* состояние «думает» и вспышка по завершении ответа */
(function(){
  var go=q('#go'),th=q('#thread');
  if(go){
    var sync=function(){B.classList.toggle('busy',go.textContent==='Стоп')};
    new MutationObserver(sync).observe(go,{childList:true,characterData:true,subtree:true});sync();
  }
  if(th)new MutationObserver(function(ms){
    ms.forEach(function(m){
      if(!m.target.classList||!m.target.classList.contains('card'))return;
      Array.prototype.forEach.call(m.addedNodes,function(n){
        if(n.nodeType===1&&n.classList.contains('ax')){
          var c=m.target;c.classList.remove('done');void c.offsetWidth;c.classList.add('done');
          setTimeout(function(){c.classList.remove('done')},1400);
        }
      });
    });
  }).observe(th,{childList:true,subtree:true});
})();

/* созвездие: лёгкая версия (пакетная отрисовка, лимит кадров, пауза при истории, настройках и прокрутке) */
(function(){
  var c=q('#fxc');if(!c||RM)return;
  var x=c.getContext('2d');if(!x)return;
  var D=FINE?Math.min(window.devicePixelRatio||1,1.5):1,STEP=FINE?15:32;
  var W=0,H=0,P=[],S=[],E=[],mxp=-9999,myp=-9999,T=0,next=2200,lastDraw=0,paused=false,scrollT=-1e4,resumeAt=0,rt=0;
  var LR=FINE?120:96,LR2=LR*LR;
  var LC=['rgba(139,92,246,.07)','rgba(139,92,246,.15)','rgba(139,92,246,.26)'];
  var NC=['rgba(216,200,255,.28)','rgba(216,200,255,.5)','rgba(216,200,255,.78)'];
  function mk(){return{x:Math.random()*W,y:Math.random()*H,vx:(Math.random()-.5)*.3,vy:(Math.random()-.5)*.3,r:Math.random()*1.3+.6,p:Math.random()*6.283}}
  function fit(){
    W=innerWidth;H=innerHeight;c.width=Math.round(W*D);c.height=Math.round(H*D);x.setTransform(D,0,0,D,0,0);
    var n=FINE?Math.max(26,Math.min(70,Math.round(W*H/18000))):Math.max(18,Math.min(38,Math.round(W*H/20000)));
    while(P.length<n)P.push(mk());
    P.length=n;
    var ne=FINE?16:10;
    while(E.length<ne)E.push({x:Math.random()*W,y:Math.random()*H,vy:-(.25+Math.random()*.5),r:Math.random()*1.2+.5});
    E.length=ne;
  }
  fit();
  addEventListener('resize',function(){
    clearTimeout(rt);
    rt=setTimeout(function(){if(Math.abs(innerWidth-W)>1||Math.abs(innerHeight-H)>180)fit()},200);
  });
  addEventListener('scroll',function(){scrollT=performance.now()},{passive:true});
  if(FINE){
    d.addEventListener('pointermove',function(e){mxp=e.clientX;myp=e.clientY},{passive:true});
    d.addEventListener('mouseleave',function(){mxp=-9999;myp=-9999});
  }
  var dr=q('#dr'),dlg=q('#dlg');
  function syncPause(){
    var p=!!((dr&&dr.classList.contains('open'))||(dlg&&dlg.open));
    if(p){paused=true}
    else if(paused){paused=false;resumeAt=performance.now()+450}
  }
  if(dr)new MutationObserver(syncPause).observe(dr,{attributes:true,attributeFilter:['class']});
  if(dlg)new MutationObserver(syncPause).observe(dlg,{attributes:true,attributeFilter:['open']});
  function frame(t){
    requestAnimationFrame(frame);
    if(paused||d.hidden||t<resumeAt||t-scrollT<140||t-lastDraw<STEP)return;
    var dt=Math.min(50,t-lastDraw),sp=B.classList.contains('busy')?2.2:1,i,j,k,a,b,dx,dy,dd,hx,hy,ex,ey,g;
    var L=[[],[],[]],N=[[],[],[]],M=[];
    lastDraw=t;T+=dt;
    x.clearRect(0,0,W,H);
    for(i=0;i<P.length;i++){
      a=P[i];a.x+=a.vx*dt*.06*sp;a.y+=a.vy*dt*.06*sp;
      if(a.x<-20)a.x=W+20;else if(a.x>W+20)a.x=-20;
      if(a.y<-20)a.y=H+20;else if(a.y>H+20)a.y=-20;
    }
    for(i=0;i<P.length;i++){
      a=P[i];
      for(j=i+1;j<P.length;j++){
        b=P[j];dx=a.x-b.x;dy=a.y-b.y;dd=dx*dx+dy*dy;
        if(dd<LR2){k=dd<LR2*.34?2:dd<LR2*.67?1:0;L[k].push(a.x,a.y,b.x,b.y)}
      }
      if(FINE){
        dx=a.x-mxp;dy=a.y-myp;dd=dx*dx+dy*dy;
        if(dd<32000){M.push(a.x,a.y);a.x-=dx*.003;a.y-=dy*.003}
      }
      k=Math.min(2,((Math.sin(T*.002+a.p)+1)*1.5)|0);
      N[k].push(a.x,a.y,a.r);
    }
    x.lineWidth=1;
    for(k=0;k<3;k++){
      if(!L[k].length)continue;
      x.strokeStyle=LC[k];x.beginPath();
      for(i=0;i<L[k].length;i+=4){x.moveTo(L[k][i],L[k][i+1]);x.lineTo(L[k][i+2],L[k][i+3])}
      x.stroke();
    }
    if(M.length){
      x.strokeStyle='rgba(232,121,249,.34)';x.beginPath();
      for(i=0;i<M.length;i+=2){x.moveTo(M[i],M[i+1]);x.lineTo(mxp,myp)}
      x.stroke();
    }
    for(k=0;k<3;k++){
      if(!N[k].length)continue;
      x.fillStyle=NC[k];x.beginPath();
      for(i=0;i<N[k].length;i+=3){x.moveTo(N[k][i]+N[k][i+2],N[k][i+1]);x.arc(N[k][i],N[k][i+1],N[k][i+2],0,6.283)}
      x.fill();
    }
    x.fillStyle='rgba(240,171,252,.55)';x.beginPath();
    for(i=0;i<E.length;i++){
      a=E[i];a.y+=a.vy*dt*.12*sp;a.x+=Math.sin(T*.001+i)*.12;
      if(a.y<-10){a.x=Math.random()*W;a.y=H+10}
      x.moveTo(a.x+a.r,a.y);x.arc(a.x,a.y,a.r,0,6.283);
    }
    x.fill();
    next-=dt;
    if(next<=0){S.push({x:Math.random()*W*.8,y:Math.random()*H*.4,l:0,v:.8+Math.random()*.7});next=3500+Math.random()*5500}
    x.lineCap='round';x.lineWidth=1.6;
    for(i=S.length-1;i>=0;i--){
      a=S[i];a.l+=dt*.0011*a.v;
      if(a.l>=1){S.splice(i,1);continue}
      hx=a.x+a.l*640;hy=a.y+a.l*360;ex=hx-120;ey=hy-67;
      g=x.createLinearGradient(ex,ey,hx,hy);
      g.addColorStop(0,'rgba(196,181,253,0)');g.addColorStop(1,'rgba(245,208,254,'+(Math.sin(Math.PI*a.l)*.9).toFixed(3)+')');
      x.strokeStyle=g;x.beginPath();x.moveTo(ex,ey);x.lineTo(hx,hy);x.stroke();
    }
  }
  requestAnimationFrame(frame);
})();

/* всплески искр по клику на кнопки (холст включается только на время всплеска) */
(function(){
  var c=q('#fxb');if(!c||RM)return;
  var x=c.getContext('2d');if(!x)return;
  var W=0,H=0,D=1,K=[],on=false,last=0,rt=0;
  var COL=['196,181,253','240,171,252','129,140,248'];
  c.style.display='none';
  function fit(){W=innerWidth;H=innerHeight;c.width=W;c.height=H;x.setTransform(1,0,0,1,0,0)}
  fit();
  addEventListener('resize',function(){
    clearTimeout(rt);
    rt=setTimeout(function(){if(!on)fit()},250);
  });
  function frame(t){
    var dt=Math.min(40,t-last),i,a;
    last=t;
    x.clearRect(0,0,W,H);
    for(i=K.length-1;i>=0;i--){
      a=K[i];a.x+=a.vx*dt*.06;a.y+=a.vy*dt*.06;a.vy+=.035*dt*.06;a.l-=dt*.0018;
      if(a.l<=0){K.splice(i,1);continue}
      x.fillStyle='rgba('+a.c+','+(a.l*.9).toFixed(3)+')';
      x.beginPath();x.arc(a.x,a.y,a.r*a.l+.4,0,6.283);x.fill();
    }
    if(K.length)requestAnimationFrame(frame);
    else{on=false;x.clearRect(0,0,W,H);c.style.display='none'}
  }
  d.addEventListener('pointerdown',function(e){
    var t=e.target&&e.target.closest?e.target.closest('.primary,.m,#ex button'):null;
    if(!t)return;
    for(var i=0;i<16;i++){
      var an=Math.random()*6.283,s=.8+Math.random()*2.6;
      K.push({x:e.clientX,y:e.clientY,vx:Math.cos(an)*s,vy:Math.sin(an)*s-.5,l:1,r:Math.random()*2+.8,c:COL[i%3]});
    }
    if(!on){on=true;c.style.display='block';last=performance.now();requestAnimationFrame(frame)}
  },{passive:true});
})();
})();
