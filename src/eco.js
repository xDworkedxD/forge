/* Экономия токенов: компактный промпт, сжатие контекста, лимиты ответа, кэш и счётчик */
const ECO_KEY='forge-eco',CACHE_KEY='forge-c',TOT_KEY='forge-t';
let eco=true,nocache=false,lastStat=null,lastTot=0;
try{eco=localStorage.getItem(ECO_KEY)!=='0'}catch(e){}
const EM={
  solve:'Solve the task: one complete working solution, then 2-4 sentences on the idea and complexity.',
  explain:'Explain how the code works step by step, note complexity and pitfalls. Do not rewrite the code.',
  bug:'Find the bugs, explain each cause briefly, give the full fixed code.',
  opt:'Optimize for speed and readability. Give the improved code, briefly say what changed and the new complexity.',
  test:'Write test cases: typical, edge and heavy, with expected output.',
  hint:'Do NOT give full code or the solution. Give 3 escalating hints: idea, key technique or data structure, step plan. Offer the next hint at the end.',
  review:'Do a code review: correctness, readability, style, security, performance. List issues by importance with fixed snippets.',
  convert:'Translate the code to the main language, keep logic and idiomatic style. Briefly note differences.',
  doc:'Add clear comments and docs without changing logic. Output the full code.'
};
const EL={brief:'Be very brief.',full:'Explain in detail, step by step.',novice:'Explain simply, like for a beginner.'};
const MT={solve:1400,explain:1000,bug:1600,opt:1600,test:1200,hint:600,review:1400,convert:1800,doc:1800};
const MF={brief:.7,full:1.4,novice:1.1};
const est=s=>{let c=0;for(let i=0;i<s.length;i++){const x=s.charCodeAt(i);if(x>1023&&x<1280)c++}return Math.ceil(c*.45+(s.length-c)*.27)};
const sq=s=>s.replace(/[ \t]+$/gm,'').replace(/\n{3,}/g,'\n\n').trim();
const fmt=n=>n>=1000?(n/1000).toFixed(1)+'k':String(n);
const mt=()=>eco?Math.max(500,Math.round(MT[mode]*MF[$('#lvl').value])):4096;

function sys(){
  const l=$('#lang').value;
  return 'Senior programming mentor. Main language: '+(l==='cpp'?'C++17':LANGS[l][0])+'. '+EM[mode]+' '+EL[$('#lvl').value]+' Reply in Russian. Code only in ```'+LANGS[l][1]+' blocks (complete, stdin/stdout). Samples and tests in ``` blocks without a language. No greetings, no restating the task, no closing remarks, no markdown tables.';
}
function ctx(){
  const m=messages,n=m.length;
  if(!eco||n<4)return m;
  const f=m[0].content;
  return [{role:'user',content:f.length>1500?f.slice(0,1500)+' …':f},m[n-2],m[n-1]];
}

const hs=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))|0;return h.toString(36)+s.length};
const cget=()=>{try{return JSON.parse(localStorage.getItem(CACHE_KEY)||'{}')}catch(e){return {}}};
const cput=(k,v)=>{try{const c=cget(),ks=Object.keys(c);if(ks.length>=20)delete c[ks[0]];c[k]=v;localStorage.setItem(CACHE_KEY,JSON.stringify(c))}catch(e){}};
function addTotal(n){
  try{
    const d=new Date().toISOString().slice(0,10);let t=JSON.parse(localStorage.getItem(TOT_KEY)||'{}');
    if(t.d!==d)t={d:d,n:0};t.n+=n;lastTot=t.n;localStorage.setItem(TOT_KEY,JSON.stringify(t));
  }catch(e){}
}

async function chat(ans,st,retry){
  const m=ctx(),sp=sys(),body={model:cfg.model,temperature:.2,stream:true,max_tokens:mt(),messages:[{role:'system',content:sp},...m]};
  const key='k'+hs(JSON.stringify(body)),skip=nocache;nocache=false;
  const full=messages.reduce((a,x)=>a+est(x.content),330),used=est(sp)+m.reduce((a,x)=>a+est(x.content),0);
  if(eco&&!skip){const c=cget()[key];if(c){st.t=c;ans.innerHTML=md(c);lastStat={hit:1,saved:full};return c}}
  const r=await fetch(cfg.url,{method:'POST',signal:ctl.signal,headers:{'Content-Type':'application/json',Authorization:'Bearer '+cfg.key},body:JSON.stringify(body)});
  if(!r.ok){
    const j=await r.json().catch(()=>({}));
    if(!retry&&(r.status===400||r.status===404)&&/model/i.test(JSON.stringify(j))){const p=await pickModel();if(p&&p!==cfg.model){cfg.model=p;save();return chat(ans,st,1)}}
    const e=j.error&&(j.error.message||j.error),err=new Error(typeof e==='string'?e:'сервис вернул ошибку');err.status=r.status;throw err;
  }
  const rd=r.body.getReader(),dec=new TextDecoder();let buf='',acc='',cut=false,u=null;
  for(;;){
    const {done,value}=await rd.read();if(done)break;
    buf+=dec.decode(value,{stream:true});
    const ls=buf.split('\n');buf=ls.pop();
    for(const l of ls){
      if(l.indexOf('data:')!==0)continue;
      const d=l.slice(5).trim();if(d==='[DONE]')continue;
      try{
        const j=JSON.parse(d),ch=j.choices&&j.choices[0];
        u=j.usage||(j.x_groq&&j.x_groq.usage)||u;
        if(ch){
          if(ch.finish_reason==='length')cut=true;
          const c=ch.delta&&ch.delta.content;
          if(c){acc+=c;st.t=acc;ans.innerHTML=md(acc)}
        }
      }catch(e){}
    }
  }
  if(!acc)throw new Error('нейросеть вернула пустой ответ, попробуйте ещё раз');
  if(cut){
    if((acc.split('```').length-1)%2)acc+='\n```';
    acc+='\n\n**⚠ Ответ обрезан лимитом экономии. Нажмите «Продолжи» или выключите экономию.**';
  }
  const pin=(u&&u.prompt_tokens)||used,pout=(u&&u.completion_tokens)||est(acc);
  lastStat={pin:pin,pout:pout,exact:!!u,saved:Math.max(0,full-pin)};
  addTotal(pin+pout);
  if(eco&&!cut)cput(key,acc);
  return acc;
}

const _send=send;send=function(t){return _send(eco?sq(t):t)};
const _ax=axAct;axAct=function(b){if(b.dataset.a==='again')nocache=true;_ax(b)};
const _sm=setMode;setMode=function(id){_sm(id);meter()};
const _acts=acts;
acts=function(c){
  _acts(c);
  if(!lastStat)return;
  const s=lastStat,d=c.querySelector('.ax'),e=document.createElement('span');lastStat=null;
  e.className='st';
  e.textContent=s.hit?'из кэша · 0 токенов · сэкономлено ≈ '+fmt(s.saved):(s.exact?'':'≈ ')+fmt(s.pin)+' + '+fmt(s.pout)+' токенов'+(s.saved>=50?' · сэкономлено ≈ '+fmt(s.saved):'')+(lastTot?' · сегодня ≈ '+fmt(lastTot):'');
  if(d)d.appendChild(e);
};

function meter(){const t=sq($('#task').value);$('#tk').textContent=t?'запрос ≈ '+fmt(est(sys())+est(t)):''}
const eb=$('#eb');
function ecoUI(){eb.textContent=eco?'⚡ Экономия: вкл':'⚡ Экономия: выкл';eb.style.color=eco?'var(--ac)':''}
eb.onclick=()=>{eco=!eco;try{localStorage.setItem(ECO_KEY,eco?'1':'0')}catch(e){}ecoUI();meter()};
$('#task').addEventListener('input',meter);
$('#lang').addEventListener('change',meter);
$('#lvl').addEventListener('change',meter);
$('#chips').insertAdjacentHTML('beforeend','<button type="button">Продолжи</button>');
ecoUI();meter();
