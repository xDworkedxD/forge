/* Forge — доп. оформление: палитры режимов, кольцо курсора, «Скопировано» (логику приложения не трогает) */
(function(){
'use strict';
var d=document,B=d.body;
var RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
var FINE=matchMedia('(hover: hover) and (pointer: fine)').matches;
function q(s,r){return (r||d).querySelector(s)}

/* «Скопировано» — зёленая вспышка кнопки */
(function(){
  var th=q('#thread');
  if(!th)return;
  new MutationObserver(function(ms){
    ms.forEach(function(m){
      var t=m.target;
      if(t.nodeType===1&&t.tagName==='BUTTON'&&t.textContent.indexOf('Скопировано')===0){
        t.classList.add('ok');
        setTimeout(function(){t.classList.remove('ok')},1500);
      }
    });
  }).observe(th,{childList:true,subtree:true});
})();

/* палитра меняется вместе с режимом (всё в фиолетовой гамме; переменные ставятся на main, чтобы не трогать всю страницу) */
(function(){
  var md=q('#modes'),M=q('main');
  if(!md||!M)return;
  var P={
    solve:['#8b5cf6','#d946ef','#a855f7'],
    explain:['#6366f1','#a855f7','#818cf8'],
    bug:['#a855f7','#ec4899','#c026d3'],
    opt:['#7c3aed','#6366f1','#8b5cf6'],
    test:['#9333ea','#c084fc','#a78bfa'],
    hint:['#818cf8','#c084fc','#a78bfa'],
    review:['#7c3aed','#db2777','#a855f7'],
    convert:['#6366f1','#d946ef','#8b5cf6'],
    doc:['#a78bfa','#f0abfc','#c084fc']
  };
  function paint(){
    var on=q('.m.on',md),p=on&&P[on.getAttribute('data-id')];
    if(!p)return;
    M.style.setProperty('--c1',p[0]);M.style.setProperty('--c2',p[1]);M.style.setProperty('--c3',p[2]);
  }
  new MutationObserver(paint).observe(md,{attributes:true,attributeFilter:['class'],subtree:true});
  paint();
})();

/* кольцо у курсора (только на компьютере с мышью) */
(function(){
  if(!FINE||RM)return;
  var r=d.createElement('div');r.className='cur';r.setAttribute('aria-hidden','true');B.appendChild(r);
  var x=-100,y=-100,tx=-100,ty=-100,raf=0,SEL='button,a,select,input,textarea';
  function loop(){
    x+=(tx-x)*.2;y+=(ty-y)*.2;
    r.style.transform='translate3d('+(x-16).toFixed(1)+'px,'+(y-16).toFixed(1)+'px,0)';
    if(Math.abs(tx-x)>.3||Math.abs(ty-y)>.3)raf=requestAnimationFrame(loop);else raf=0;
  }
  d.addEventListener('pointermove',function(e){
    tx=e.clientX;ty=e.clientY;
    var h=e.target&&e.target.closest?e.target.closest(SEL):null;
    r.classList.toggle('hov',!!h);
    r.classList.add('on');
    if(!raf)raf=requestAnimationFrame(loop);
  },{passive:true});
  d.addEventListener('pointerdown',function(){r.classList.add('dn')});
  d.addEventListener('pointerup',function(){r.classList.remove('dn')});
  d.addEventListener('mouseleave',function(){r.classList.remove('on')});
})();
})();
