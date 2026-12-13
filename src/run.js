/* Forge (logic): полноценные поля ввода (stdin) и вывода (stdout, stderr, код, время), правка кода и песочница без ИИ */
(()=>{
const NL=String.fromCharCode(10),Q=String.fromCharCode(34);
const g=id=>document.getElementById(id);
const el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e};
const getCode=c=>(typeof c.innerText==='string'&&c.innerText)?c.innerText:c.textContent;

async function runWb(k,code,stdin){
  const t0=Date.now();
  if(k==='java')code=code.replace(/public +class/,'class');
  const body={code:code,compiler:await wbName(k),stdin:stdin};
  if(k==='cpp')body['compiler-option-raw']='-O2'+NL+'-std=c++17';
  const r=await fetch('https://wandbox.org/api/compile.json',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const t=await r.text();let j;try{j=JSON.parse(t)}catch(x){throw new Error(t.slice(0,120))}
  const ce=j.compiler_error||'';
  return{out:j.program_output||'',err:ce+(j.program_error||''),ok:String(j.status)==='0'&&!ce,status:j.status,ms:Date.now()-t0};
}
function show(oe,ee,st,res){
  oe.textContent=res.out||(res.err?'':'(программа ничего не вывела)');
  ee.textContent=res.err;
  st.textContent=(res.ok?'Готово':'Ошибка')+' · код '+(res.status===undefined?'?':res.status)+' · '+res.ms+' мс';
  st.className='io-st '+(res.ok?'ok':'bad');
}
function fail(ee,st,x){ee.textContent='Не удалось запустить код онлайн ('+(x.message||x)+'). Проверьте интернет.';st.textContent='Ошибка';st.className='io-st bad'}

blk=function(p){
  const i=p.indexOf(NL),tag=(i<0?p:p.slice(0,i)).trim().toLowerCase();
  let code=i<0?'':p.slice(i+1);if(code.endsWith(NL))code=code.slice(0,-1);
  const k=lk(tag),L=LANGS[k];
  return `<div class='cb' data-k='${k||''}'><div class='ch'><span>${L?L[3]:'ввод / вывод'}</span><div><button data-a='copy'>Копировать</button>${L?`<button data-a='edit'>Править</button><button data-a='dl'>Скачать</button><button data-a='run'>Запустить</button>`:''}</div></div><pre><code>${hl(code,k)}</code></pre>${L?`<div class='run' hidden><label class='io-l'>Ввод (stdin)</label><textarea class='io-in' rows='4' spellcheck='false' placeholder='Данные, которые читает программа'></textarea><div class='io-bar'><button class='primary sm' data-a='exec'>Выполнить</button><span class='io-st'></span><span class='fx'></span></div><label class='io-l'>Вывод</label><div class='io-out'><pre class='o-out'></pre><pre class='o-err'></pre></div></div>`:''}</div>`;
};
exec=async function(cb,b){
  const k=cb.dataset.k,oe=cb.querySelector('.o-out'),ee=cb.querySelector('.o-err'),st=cb.querySelector('.io-st'),fx=cb.querySelector('.fx');
  fx.innerHTML='';oe.textContent='';ee.textContent='';st.className='io-st';st.textContent='Компиляция и запуск…';b.disabled=true;
  try{
    const res=await runWb(k,getCode(cb.querySelector('code')),cb.querySelector('.io-in').value);
    show(oe,ee,st,res);
    if(!res.ok){cb.dataset.err=res.err.slice(0,1500)||'программа завершилась с ошибкой';fx.innerHTML=`<button class='ghost sm' data-a='fix'>Исправить с ИИ</button>`}
  }catch(x){fail(ee,st,x)}
  finally{b.disabled=false}
};
const th=g('thread');
if(th)th.addEventListener('click',e=>{
  const b=e.target.closest('button[data-a=edit]');if(!b)return;
  const cb=b.closest('.cb'),code=cb.querySelector('code'),k=cb.dataset.k;
  if(code.dataset.ed==='1'){code.contentEditable='false';code.dataset.ed='';code.innerHTML=hl(getCode(code),k);b.textContent='Править';return}
  code.textContent=getCode(code);
  try{code.contentEditable='plaintext-only'}catch(x){}
  if(code.contentEditable!=='plaintext-only')code.contentEditable='true';
  code.dataset.ed='1';b.textContent='Готово';code.focus();
});

/* ---- песочница ---- */
const EXS={
  cpp:['#include <iostream>','int main(){int a,b;std::cin>>a>>b;std::cout<<a+b<<std::endl;return 0;}'].join(NL),
  python:['a,b=map(int,input().split())','print(a+b)'].join(NL),
  java:['import java.util.*;','class Main{public static void main(String[] x){Scanner s=new Scanner(System.in);System.out.println(s.nextInt()+s.nextInt());}}'].join(NL),
  c:['#include <stdio.h>','int main(){int a,b;scanf('+Q+'%d %d'+Q+',&a,&b);printf('+Q+'%d'+Q+',a+b);return 0;}'].join(NL),
  js:['const [a,b]=require('+Q+'fs'+Q+').readFileSync(0,'+Q+'utf8'+Q+').split(/ +/).map(Number);','console.log(a+b)'].join(NL),
  cs:'using System;class P{static void Main(){var s=Console.ReadLine().Split(' + "' '" + ');Console.WriteLine(int.Parse(s[0])+int.Parse(s[1]));}}',
  go:['package main','import '+Q+'fmt'+Q,'func main(){var a,b int;fmt.Scan(&a,&b);fmt.Println(a+b)}'].join(NL),
  rust:['use std::io::*;','fn main(){let mut s=String::new();stdin().read_line(&mut s).unwrap();let v:Vec<i32>=s.split_whitespace().map(|x|x.parse().unwrap()).collect();println!('+Q+'{}'+Q+',v[0]+v[1]);}'].join(NL)
};
const modes=g('modes');
if(modes){
  const sb=el('section',null,`<div class='sb-h'><b>Песочница</b><span>Пишите и запускайте код без нейросети. Язык выбирается в списке рядом с главной кнопкой.</span></div><label class='io-l' for='sb-code'>Код</label><textarea id='sb-code' rows='12' spellcheck='false'></textarea><label class='io-l' for='sb-in'>Ввод (stdin)</label><textarea id='sb-in' rows='4' spellcheck='false' placeholder='Например: 2 3'>2 3</textarea><div class='io-bar'><button type='button' class='primary' id='sb-run'>Выполнить</button><button type='button' class='ghost sm' id='sb-ex'>Пример для языка</button><span class='io-st' id='sb-st'></span></div><label class='io-l'>Вывод</label><div class='io-out'><pre class='o-out' id='sb-out'></pre><pre class='o-err' id='sb-err'></pre></div>`);
  sb.id='sb';sb.hidden=true;
  const btn=el('button','ghost sm fg-sbx','Песочница: запуск кода без ИИ');btn.type='button';
  modes.insertAdjacentElement('afterend',btn);
  const anchor=g('thread');if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(sb,anchor);else document.body.appendChild(sb);
  const fill=()=>{g('sb-code').value=EXS[g('lang').value]||''};
  btn.addEventListener('click',()=>{sb.hidden=!sb.hidden;if(!sb.hidden&&!g('sb-code').value)fill()});
  g('sb-ex').addEventListener('click',fill);
  g('sb-run').addEventListener('click',async()=>{
    const b=g('sb-run');b.disabled=true;g('sb-st').className='io-st';g('sb-st').textContent='Компиляция и запуск…';g('sb-out').textContent='';g('sb-err').textContent='';
    try{show(g('sb-out'),g('sb-err'),g('sb-st'),await runWb(g('lang').value,g('sb-code').value,g('sb-in').value))}
    catch(x){fail(g('sb-err'),g('sb-st'),x)}
    finally{b.disabled=false}
  });
  g('sb-code').addEventListener('keydown',e=>{
    if(e.key==='Tab'&&!e.shiftKey){e.preventDefault();const t=e.target,s=t.selectionStart;t.value=t.value.slice(0,s)+'    '+t.value.slice(t.selectionEnd);t.selectionStart=t.selectionEnd=s+4}
  });
}
})();
