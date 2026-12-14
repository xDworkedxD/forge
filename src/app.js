const $=s=>document.querySelector(s);
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LANGS={cpp:['C++','cpp','gcc-head','main.cpp'],python:['Python','python','cpython-head','main.py'],java:['Java','java','openjdk-head','Main.java'],c:['C','c','gcc-head-c','main.c'],js:['JavaScript','js','nodejs-head','main.js'],cs:['C#','cs','mono-head','main.cs'],go:['Go','go','go-head','main.go'],rust:['Rust','rust','rust-head','main.rs']};
const MODES=[
 {id:'solve',n:'Решить задачу',b:'Решить',ph:'Вставьте условие задачи…',p:'Реши задачу: дай полное рабочее решение, затем коротко объясни идею и сложность.'},
 {id:'explain',n:'Объяснить код',b:'Объяснить',ph:'Вставьте код, который нужно разобрать…',p:'Объясни, как работает код, по шагам. Укажи сложность и возможные проблемы. Код переписывать не нужно.'},
 {id:'bug',n:'Найти ошибку',b:'Найти ошибку',ph:'Вставьте код и, если есть, текст ошибки или описание проблемы…',p:'Найди ошибки в коде, объясни причину каждой и дай исправленную версию целиком.'},
 {id:'opt',n:'Оптимизировать',b:'Оптимизировать',ph:'Вставьте код, который нужно ускорить или упростить…',p:'Оптимизируй код по скорости и читаемости. Дай улучшенную версию и объясни, что изменилось и как это влияет на сложность.'},
 {id:'test',n:'Написать тесты',b:'Создать тесты',ph:'Вставьте код или условие задачи…',p:'Придумай набор тестов: обычные, граничные и тяжёлые случаи, с ожидаемым результатом.'},
 {id:'hint',n:'Подсказка',b:'Дать подсказку',ph:'Вставьте условие задачи, которую хотите решить сами…',p:'Не давай готовое решение и полный код. Дай три нарастающие подсказки: идея, ключевой приём или структура данных, план шагов. В конце предложи следующую подсказку.'},
 {id:'review',n:'Код-ревью',b:'Проверить',ph:'Вставьте код для ревью…',p:'Проведи код-ревью: корректность, читаемость, стиль, безопасность, производительность. Перечисли замечания по важности и покажи исправленные фрагменты.'},
 {id:'convert',n:'Перевести код',b:'Перевести',ph:'Вставьте код — он будет переведён на выбранный язык…',p:'Переведи присланный код на язык, указанный как основной, сохранив логику и идиоматичный стиль. Кратко отметь отличия.'},
 {id:'doc',n:'Комментарии',b:'Прокомментировать',ph:'Вставьте код, который нужно прокомментировать…',p:'Добавь понятные комментарии и документацию к коду, не меняя логику. Выдай код целиком.'}
];
const EX=[
 ['Сумма двух чисел','Напиши программу, которая складывает два числа a и b','solve'],
 ['Решето Эратосфена','Выведи все простые числа от 1 до N (N ≤ 10^7) максимально быстро','solve'],
 ['Найти баг','#include <iostream>\nint main() {\n    int a[5];\n    for (int i = 0; i <= 5; i++) a[i] = i * i;\n    std::cout << a[5] << std::endl;\n}','bug'],
 ['Ускорить код','#include <iostream>\nusing namespace std;\nint main() {\n    int n; cin >> n;\n    long long s = 0;\n    for (int i = 1; i <= n; i++)\n        for (int j = 1; j <= i; j++) s += j;\n    cout << s;\n}','opt']
];
const LV={brief:'Объясняй коротко и по делу.',full:'Объясняй подробно, с разбором каждого шага.',novice:'Объясняй простыми словами, как новичку, без жаргона.'};
const CHIPS=['Оптимизируй по скорости и памяти','Объясни подробнее, шаг за шагом','Добавь тесты и граничные случаи','Перепиши на Python'];
const PRESETS={
 groq:{url:'https://api.groq.com/openai/v1/chat/completions',model:'llama-3.3-70b-versatile'},
 gemini:{url:'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',model:'gemini-2.5-flash'},
 openrouter:{url:'https://openrouter.ai/api/v1/chat/completions',model:'meta-llama/llama-3.3-70b-instruct:free'},
 openai:{url:'https://api.openai.com/v1/chat/completions',model:'gpt-4o-mini'},
 custom:{url:'',model:''}
};
const PN={openrouter:'OpenRouter',gemini:'Gemini',groq:'Groq',openai:'OpenAI',custom:'выбранный сервис'};
let cfg={provider:'groq',...PRESETS.groq,key:''},mode='solve',sid=0,messages=[],hist=[],working=false,ctl=null;
try{const s=JSON.parse(sessionStorage.getItem('cpp-solver')||localStorage.getItem('cpp-solver')||'null');if(s)cfg={...cfg,...s}}catch(e){}
try{hist=JSON.parse(localStorage.getItem('forge-h')||'[]');if(!Array.isArray(hist))hist=[];hist=hist.filter(h=>h&&typeof h.id==='number'&&typeof h.t==='string'&&MODES.some(m=>m.id===h.mode)&&Object.prototype.hasOwnProperty.call(LANGS,h.lang)&&Array.isArray(h.msgs)&&h.msgs.every(m=>m&&(m.role==='user'||m.role==='assistant')&&typeof m.content==='string'))}catch(e){hist=[]}
function detect(k){return /^gsk_/.test(k)?'groq':/^sk-or-/.test(k)?'openrouter':/^AIza/.test(k)?'gemini':null}
function fixProvider(){const d=detect(cfg.key);if(d&&d!==cfg.provider)cfg={...cfg,provider:d,...PRESETS[d]}}
function save(){try{const v=JSON.stringify(cfg);if(localStorage.getItem('forge-nokeep')==='1'){sessionStorage.setItem('cpp-solver',v);localStorage.removeItem('cpp-solver')}else{localStorage.setItem('cpp-solver',v);sessionStorage.removeItem('cpp-solver')}}catch(e){}}
fixProvider();

/* подсветка */
const KW=new Set('alignas auto break case catch class const constexpr continue default delete do else enum explicit extern false for friend goto if inline namespace new noexcept nullptr operator private protected public return sizeof static struct switch template this throw true try typedef typename union using virtual while def elif except finally from import in is lambda None not or and pass raise with yield async await global del True False abstract extends final implements interface package super synchronized throws var let function export fn mut impl pub mod use match loop move ref trait where crate func go chan defer select type range readonly override string_view'.split(' '));
const TY=new Set('int long short char bool float double void unsigned signed size_t string vector map set unordered_map unordered_set pair array queue stack deque cin cout cerr endl std byte i8 i16 i32 i64 u8 u16 u32 u64 usize f32 f64 str String Vec Option Result Integer Boolean Double List Map Math Object int8 int16 int32 int64 uint rune error bytes dict list tuple self'.split(' '));
const RC=/(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`[^`]*`)|(^[ \t]*#[^\n]*)|(\b\d[\w.]*)|([A-Za-z_]\w*)/gm;
const RP=/(#[^\n]*)|("""[\s\S]*?"""|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(\u0000)|(\b\d[\w.]*)|([A-Za-z_]\w*)/gm;
function hl(code,k){
  if(!k||code.length>20000)return esc(code);
  const re=new RegExp((k==='python'?RP:RC).source,'gm');
  let o='',l=0,m;
  while((m=re.exec(code))){
    o+=esc(code.slice(l,m.index));const t=esc(m[0]);
    o+=m[1]?'<i class="c">'+t+'</i>':m[2]?'<i class="s">'+t+'</i>':m[3]?'<i class="p">'+t+'</i>':m[4]?'<i class="n">'+t+'</i>':KW.has(m[0])?'<i class="k">'+t+'</i>':TY.has(m[0])?'<i class="t">'+t+'</i>':/^\s*\(/.test(code.slice(re.lastIndex,re.lastIndex+3))?'<i class="f">'+t+'</i>':t;
    l=re.lastIndex;
  }
  return o+esc(code.slice(l));
}

/* разметка ответа */
const inl=s=>esc(s).replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>');
function prose(t){
  return t.split(/\n{2,}/).map(b=>{b=b.trim();if(!b)return '';
    if(/^#{1,4}\s/.test(b))return '<h4>'+inl(b.replace(/^#+\s*/,''))+'</h4>';
    if(/^([-*]|\d+[.)])\s/.test(b))return '<ul>'+b.split(/\n(?=(?:[-*]|\d+[.)])\s)/).map(x=>'<li>'+inl(x.replace(/^([-*]|\d+[.)])\s+/,''))+'</li>').join('')+'</ul>';
    return '<p>'+inl(b).replace(/\n/g,'<br>')+'</p>';
  }).join('');
}
function lk(tag){const a={'c++':'cpp',py:'python',javascript:'js',csharp:'cs',rs:'rust',golang:'go'};const hp=Object.prototype.hasOwnProperty;tag=hp.call(a,tag)?a[tag]:tag;return hp.call(LANGS,tag)?tag:null}
function blk(p){
  const i=p.indexOf('\n'),tag=(i<0?p:p.slice(0,i)).trim().toLowerCase(),code=i<0?'':p.slice(i+1).replace(/\n$/,''),k=lk(tag),L=LANGS[k];
  return '<div class="cb" data-k="'+(k||'')+'"><div class="ch"><span>'+(L?L[3]:'ввод / вывод')+'</span><div><button data-a="copy">Копировать</button>'+(L?'<button data-a="dl">Скачать</button><button data-a="run">Запустить</button>':'')+'</div></div><pre><code>'+hl(code,k)+'</code></pre>'+(L?'<div class="run" hidden><textarea rows="2" placeholder="Входные данные (stdin), если программа их читает"></textarea><button class="primary sm" data-a="exec">Выполнить</button><pre class="out"></pre><div class="fx"></div></div>':'')+'</div>';
}
const md=t=>t.split('```').map((p,i)=>i%2?blk(p):prose(p)).join('');

/* интерфейс */
function renderModes(){$('#modes').innerHTML=MODES.map(m=>'<button class="m" data-id="'+m.id+'" type="button">'+m.n+'</button>').join('')}
function setMode(id){mode=id;const m=MODES.find(x=>x.id===id);$('#task').placeholder=m.ph;if(!working)$('#go').textContent=m.b;document.querySelectorAll('.m').forEach(b=>b.classList.toggle('on',b.dataset.id===id))}
function busy(b){working=b;$('#go').textContent=b?'Стоп':MODES.find(m=>m.id===mode).b;$('#fs').textContent=b?'Стоп':'Отправить';$('#fi').disabled=b}
const fail=m=>{$('#err').textContent=m};
function card(q,smooth){
  const a=document.createElement('article');a.className='card';
  a.innerHTML='<div class="q">'+esc(q)+'</div><div class="ans"><span class="dots"></span></div>';
  $('#thread').appendChild(a);a.scrollIntoView({behavior:smooth===false?'auto':'smooth',block:'start'});return a;
}
function drawHist(){
  $('#hl').innerHTML=hist.length?hist.map(h=>'<button data-id="'+esc(String(h.id))+'"><b>'+esc(h.t)+'</b><small>'+MODES.find(m=>m.id===h.mode).n+' · '+LANGS[h.lang][0]+'</small></button>').join(''):'<p class="mu">Здесь появятся ваши запросы.</p>';
}
function saveHist(){
  const e={id:sid,t:messages[0].content.split('\n')[0].slice(0,70),mode,lang:$('#lang').value,msgs:messages};
  hist=[e,...hist.filter(h=>h.id!==sid)].slice(0,25);
  try{localStorage.setItem('forge-h',JSON.stringify(hist))}catch(x){}
  drawHist();
}
function restore(id){
  const h=hist.find(x=>x.id==id);if(!h)return;
  sid=h.id;messages=h.msgs.slice();setMode(h.mode);$('#lang').value=h.lang;
  $('#thread').innerHTML='';$('#ex').hidden=true;
  for(let i=0;i<messages.length;i+=2){const c=card(messages[i].content,false);if(messages[i+1])c.querySelector('.ans').innerHTML=md(messages[i+1].content)}
  const cs=document.querySelectorAll('.card');if(cs.length&&messages.length%2===0)acts(cs[cs.length-1]);
  $('#fu').hidden=false;$('#dr').classList.remove('open');
}

/* нейросеть */
function sys(){
  const m=MODES.find(x=>x.id===mode),l=$('#lang').value;
  return 'Ты — старший инженер и наставник по программированию. Основной язык: '+(l==='cpp'?'C++17':LANGS[l][0])+'. '+m.p+' Правила: весь код — в блоках ```'+LANGS[l][1]+' (решение одним полным рабочим блоком, ввод из stdin, вывод в stdout). Пояснения пиши по-русски. '+LV[$('#lvl').value]+' Без таблиц Markdown. Примеры ввода/вывода и тесты давай отдельными блоками ``` без указания языка.';
}
async function pickModel(){
  const r=await fetch(cfg.url.replace(/\/chat\/completions\/?$/,'/models'),{headers:{Authorization:'Bearer '+cfg.key}});
  if(!r.ok)return null;
  const j=await r.json();
  const ids=(j.data||[]).map(m=>m.id).filter(id=>id&&!/whisper|guard|tts|embed|moderation|playai|orpheus|image/i.test(id)&&(cfg.provider!=='openrouter'||/:free$/.test(id)));
  return ids.find(id=>/gpt-oss-120b|70b|versatile/i.test(id))||ids[0]||null;
}
function explain(e){
  const s=e.status;
  if(s===401||s===403)return 'Сервис не принял ключ (код '+s+'). Проверьте ключ в настройках. Если включён VPN, попробуйте сменить страну.';
  if(s===429)return 'Превышен лимит бесплатных запросов. Подождите минуту и повторите.';
  if(e instanceof TypeError)return 'Нет связи с «'+PN[cfg.provider]+'». Проверьте интернет и VPN. Если файл открыт внутри приложения, откройте его в браузере.';
  return (s?'Ошибка '+s+': ':'')+(e.message||e);
}
async function chat(ans,st,retry){
  const r=await fetch(cfg.url,{method:'POST',signal:ctl.signal,headers:{'Content-Type':'application/json',Authorization:'Bearer '+cfg.key},body:JSON.stringify({model:cfg.model,temperature:.2,stream:true,messages:[{role:'system',content:sys()},...messages]})});
  if(!r.ok){
    const j=await r.json().catch(()=>({}));
    if(!retry&&(r.status===400||r.status===404)&&/model/i.test(JSON.stringify(j))){const m=await pickModel();if(m&&m!==cfg.model){cfg.model=m;save();return chat(ans,st,1)}}
    const e=j.error&&(j.error.message||j.error),err=new Error(typeof e==='string'?e:'сервис вернул ошибку');err.status=r.status;throw err;
  }
  const rd=r.body.getReader(),dec=new TextDecoder();let buf='',acc='';
  for(;;){
    const {done,value}=await rd.read();if(done)break;
    buf+=dec.decode(value,{stream:true});
    const ls=buf.split('\n');buf=ls.pop();
    for(const l of ls){
      if(l.indexOf('data:')!==0)continue;
      const d=l.slice(5).trim();if(d==='[DONE]')continue;
      try{const c=JSON.parse(d).choices[0].delta.content;if(c){acc+=c;st.t=acc;ans.innerHTML=md(acc)}}catch(e){}
    }
  }
  if(!acc)throw new Error('нейросеть вернула пустой ответ, попробуйте ещё раз');
  return acc;
}
async function send(text){
  if(working)return;
  if(!cfg.key){fail('Добавьте API-ключ в настройках.');openSettings();return}
  fixProvider();save();fail('');
  messages.push({role:'user',content:text});
  const c=card(text),ans=c.querySelector('.ans'),st={t:''};ctl=new AbortController();busy(true);
  const done=t=>{messages.push({role:'assistant',content:t});ans.innerHTML=md(t);saveHist();$('#fu').hidden=false;acts(c)};
  try{done(await chat(ans,st))}
  catch(e){
    if(e.name==='AbortError'){if(st.t)done(st.t);else{messages.pop();c.remove()}}
    else{messages.pop();ans.innerHTML='<p class="bad">'+esc(explain(e))+'</p>'}
  }
  finally{busy(false)}
}
function stop(){if(ctl)ctl.abort()}
function acts(c){
  document.querySelectorAll('.ax').forEach(x=>x.remove());
  const d=document.createElement('div');d.className='ax';
  d.innerHTML='<button data-a="again">Повторить</button><button data-a="mdcopy">Копировать ответ</button><button data-a="share">Поделиться</button>';
  c.appendChild(d);
}
function axAct(b){
  const a=b.dataset.a,last=messages[messages.length-1];
  if(a==='again'){if(working||messages.length<2)return;const u=messages[messages.length-2].content;messages.splice(-2);const cs=document.querySelectorAll('.card');cs[cs.length-1].remove();send(u)}
  else if(a==='mdcopy')copy(last.content,b);
  else if(a==='share'){
    const approved=window.confirm('Ссылка будет содержать всю переписку, включая отправленный код. Любой, кому вы передадите ссылку, сможет её прочитать. Продолжить?');
    if(!approved)return;
    const u=location.origin+location.pathname+'#s='+btoa(unescape(encodeURIComponent(JSON.stringify({m:mode,l:$('#lang').value,g:messages}))));
    if(navigator.share)navigator.share({title:'Forge',url:u}).catch(()=>{});else copy(u,b);
  }
}
function start(){
  if(working)return;const t=$('#task').value.trim();if(!t){$('#task').focus();return}
  sid=Date.now();messages=[];$('#thread').innerHTML='';$('#fu').hidden=true;$('#ex').hidden=true;send(t);
}

/* запуск кода (онлайн-компилятор Wandbox) */
async function exec(cb,b){
  const k=cb.dataset.k,out=cb.querySelector('.out'),fx=cb.querySelector('.fx');
  fx.innerHTML='';out.className='out';out.textContent='Компиляция и запуск…';b.disabled=true;
  try{
    const body={code:cb.querySelector('code').textContent,compiler:LANGS[k][2],stdin:cb.querySelector('textarea').value};
    if(k==='cpp')body['compiler-option-raw']='-O2\n-std=c++17';
    const r=await fetch('https://wandbox.org/api/compile.json',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const j=await r.json(),er=(j.compiler_error||'')+(j.program_error||''),bad=String(j.status)!=='0'||j.compiler_error;
    out.textContent=((j.program_output||'')+er)||'(программа ничего не вывела)';
    if(bad){out.className='out bad';cb.dataset.err=er.slice(0,1500)||'программа завершилась с ошибкой';fx.innerHTML='<button class="ghost sm" data-a="fix">Исправить с ИИ</button>'}
  }catch(e){out.className='out bad';out.textContent='Не удалось запустить код онлайн ('+(e.message||e)+'). Проверьте интернет.'}
  finally{b.disabled=false}
}
async function copy(text,b){
  try{await navigator.clipboard.writeText(text)}
  catch(e){const a=document.createElement('textarea');a.value=text;document.body.appendChild(a);a.select();document.execCommand('copy');a.remove()}
  const o=b.textContent;b.textContent='Скопировано ✓';setTimeout(()=>b.textContent=o,1500);
}

/* настройки */
function openSettings(){$('#prov').value=cfg.provider;$('#url').value=cfg.url;$('#model').value=cfg.model;$('#key').value=cfg.key;$('#dlg').showModal()}
$('#prov').onchange=e=>{const p=PRESETS[e.target.value];$('#url').value=p.url;$('#model').value=p.model};
$('#key').addEventListener('input',e=>{const p=detect(e.target.value.trim());if(p&&p!==$('#prov').value){$('#prov').value=p;$('#url').value=PRESETS[p].url;$('#model').value=PRESETS[p].model}});
$('#form').onsubmit=()=>{cfg={provider:$('#prov').value,url:$('#url').value.trim(),model:$('#model').value.trim(),key:$('#key').value.trim()};fixProvider();save();fail('');$('#nk').hidden=!!cfg.key};
$('#cancel').onclick=()=>$('#dlg').close();
$('#bs').onclick=openSettings;

/* события */
$('#modes').onclick=e=>{const b=e.target.closest('.m');if(b)setMode(b.dataset.id)};
$('#go').onclick=()=>working?stop():start();
$('#task').addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter')start()});
$('#ex').onclick=e=>{const b=e.target.closest('button');if(!b)return;const x=EX[b.dataset.i];setMode(x[2]);$('#task').value=x[1];$('#task').focus()};
$('#chips').onclick=e=>{const b=e.target.closest('button');if(b&&!working)send(b.textContent)};
$('#ff').onsubmit=e=>{e.preventDefault();if(working){stop();return}const v=$('#fi').value.trim();if(v){$('#fi').value='';send(v)}};
$('#bh').onclick=()=>$('#dr').classList.toggle('open');
$('#hx').onclick=()=>$('#dr').classList.remove('open');
$('#hc').onclick=()=>{hist=[];try{localStorage.removeItem('forge-h')}catch(e){}drawHist()};
$('#hl').onclick=e=>{const b=e.target.closest('button');if(b)restore(b.dataset.id)};
$('#thread').addEventListener('click',e=>{
  const b=e.target.closest('button[data-a]');if(!b)return;
  if(b.closest('.ax')){axAct(b);return}
  const cb=b.closest('.cb'),a=b.dataset.a,code=cb.querySelector('code').textContent,k=cb.dataset.k;
  if(a==='copy')copy(code,b);
  else if(a==='dl'){const u=URL.createObjectURL(new Blob([code],{type:'text/plain'})),x=document.createElement('a');x.href=u;x.download=LANGS[k][3];x.click();URL.revokeObjectURL(u)}
  else if(a==='run'){const r=cb.querySelector('.run');r.hidden=!r.hidden}
  else if(a==='exec')exec(cb,b);
  else if(a==='fix'&&!working)send('Этот код не работает:\n```'+LANGS[k][1]+'\n'+code+'\n```\nОшибка:\n'+cb.dataset.err+'\n\nИсправь код и коротко объясни, что было не так.');
});

/* старт */
$('#lang').innerHTML=Object.keys(LANGS).map(k=>'<option value="'+k+'">'+LANGS[k][0]+'</option>').join('');
$('#chips').innerHTML=CHIPS.map(c=>'<button type="button">'+c+'</button>').join('');
$('#ex').innerHTML=EX.map((x,i)=>'<button type="button" data-i="'+i+'"><b>'+x[0]+'</b><small>'+MODES.find(m=>m.id===x[2]).n+'</small></button>').join('');
renderModes();setMode('solve');drawHist();
$('#nk').hidden=!!cfg.key;$('#nkb').onclick=openSettings;
if(location.hash.indexOf('#s=')===0&&location.hash.length<700000)try{
  const o=JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(3)))));
  const ok=o&&Array.isArray(o.g)&&o.g.length>1&&o.g.length<=60&&MODES.some(m=>m.id===o.m)&&typeof o.l==='string'&&Object.prototype.hasOwnProperty.call(LANGS,o.l)&&o.g.every(m=>m&&(m.role==='user'||m.role==='assistant')&&typeof m.content==='string'&&m.content.length<=40000)&&o.g.reduce((x,m)=>x+m.content.length,0)<=200000;
  if(ok){const h={id:Date.now(),mode:o.m,lang:o.l,msgs:o.g.map(m=>({role:m.role,content:m.content}))};hist=[h,...hist];restore(h.id)}
}catch(e){}
(()=>{
  const c=$('#em'),x=c.getContext('2d');if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  let w,h;const p=[],R=()=>{w=c.width=innerWidth;h=c.height=innerHeight};R();addEventListener('resize',R);
  for(let i=0;i<36;i++)p.push({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:Math.random()*1.6+.4,v:Math.random()*.35+.1,a:Math.random()});
  (function f(){
    x.clearRect(0,0,w,h);
    for(const e of p){e.y-=e.v;e.x+=Math.sin(e.y/40+e.a*6)*.25;if(e.y<-5){e.y=h+5;e.x=Math.random()*w}
      x.fillStyle='rgba(255,'+(150+e.a*60|0)+',70,'+(.15+e.a*.35)+')';x.beginPath();x.arc(e.x,e.y,e.r,0,7);x.fill()}
    document.hidden?setTimeout(f,500):requestAnimationFrame(f);
  })();
})();
