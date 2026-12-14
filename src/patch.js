/* Правки по итогам e2e-тестов: актуальная модель Groq, язык кода в ответах, компиляторы Wandbox */
PRESETS.groq.model='openai/gpt-oss-120b';
if(cfg.provider==='groq'&&cfg.model==='llama-3.3-70b-versatile'){cfg.model=PRESETS.groq.model;save()}

const _f=window.fetch;
window.fetch=function(u,i){
  try{
    if(i&&i.body&&/groq[.]com/.test(String(u))&&/chat/.test(String(u))){
      const b=JSON.parse(i.body);
      if(/gpt-oss/.test(b.model)&&!b.reasoning_effort){b.reasoning_effort='low';i=Object.assign({},i,{body:JSON.stringify(b)})}
    }
  }catch(e){}
  return _f.call(window,u,i);
};

function sys(){
  const l=$('#lang').value;
  return 'Senior programming mentor. Main language: '+(l==='cpp'?'C++17':LANGS[l][0])+' (switch only if the user asks for another one). '+EM[mode]+' '+EL[$('#lvl').value]+' Reply in Russian. Put code in fenced blocks tagged with the real language of that code (complete programs, stdin/stdout). Sample input/output and tests go in fenced blocks without a language tag. No greetings, no restating the task, no closing remarks, no markdown tables.';
}

let WBL=null;
async function wbName(k){
  if(!WBL){try{const c=JSON.parse(localStorage.getItem('forge-wb')||'null');if(c&&Date.now()-c.t<864e5)WBL=c.l}catch(e){}}
  if(!WBL){
    const l=await (await fetch('https://wandbox.org/api/list.json')).json();
    WBL={};for(const x of l)(WBL[x.language]=WBL[x.language]||[]).push(x.name);
    try{localStorage.setItem('forge-wb',JSON.stringify({t:Date.now(),l:WBL}))}catch(e){}
  }
  const R={cpp:['C++',/^gcc-head$/],c:['C',/^gcc-head-c$/],python:['Python',/^cpython-3[.][0-9]+[.][0-9]+$/],java:['Java',/./],js:['JavaScript',/^nodejs-/],cs:['C#',/^mono-/],go:['Go',/./],rust:['Rust',/./]}[k];
  const a=WBL[R[0]]||[];
  return a.find(n=>R[1].test(n))||a[0]||LANGS[k][2];
}
async function exec(cb,b){
  const k=cb.dataset.k,out=cb.querySelector('.out'),fx=cb.querySelector('.fx'),NL=String.fromCharCode(10);
  fx.innerHTML='';out.className='out';out.textContent='Компиляция и запуск…';b.disabled=true;
  try{
    let code=cb.querySelector('code').textContent;
    if(k==='java')code=code.replace(/public +class/,'class');
    const body={code:code,compiler:await wbName(k),stdin:cb.querySelector('textarea').value};
    if(k==='cpp')body['compiler-option-raw']='-O2'+NL+'-std=c++17';
    const r=await fetch('https://wandbox.org/api/compile.json',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const t=await r.text();let j;try{j=JSON.parse(t)}catch(e){throw new Error(t.slice(0,120))}
    const er=(j.compiler_error||'')+(j.program_error||''),bad=String(j.status)!=='0'||j.compiler_error;
    out.textContent=((j.program_output||'')+er)||'(программа ничего не вывела)';
    if(bad){out.className='out bad';cb.dataset.err=er.slice(0,1500)||'программа завершилась с ошибкой';fx.innerHTML='<button class="ghost sm" data-a="fix">Исправить с ИИ</button>'}
  }catch(e){out.className='out bad';out.textContent='Не удалось запустить код онлайн ('+(e.message||e)+'). Проверьте интернет.'}
  finally{b.disabled=false}
}

/* подключение бесплатного режима (free, safe, run) */
(function(){['free.css','run.css'].forEach(function(h){var l=document.createElement('link');l.rel='stylesheet';l.href=h;document.head.appendChild(l)});['free.js','safe.js','run.js'].forEach(function(f){var s=document.createElement('script');s.src=f==='free.js'?f+'?v=turnstile-596bc09':f;s.async=false;document.head.appendChild(s)})})();
