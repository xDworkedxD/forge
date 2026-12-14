/* Forge Free (logic): бесплатный режим без ключа, дневной лимит токенов, вход и регистрация.
   Токен доступа живёт только в памяти, refresh-токен в sessionStorage (до закрытия вкладки).
   Тексты сервера выводятся через textContent. */
(()=>{
const API='https://edhinngbbchkiipoypah.supabase.co',FN=API+'/functions/v1/forge',PK='sb_publishable_9JzqNWb3-bAfMowzKilGQg_mvrD1o35';
const TURNSTILE_SITEKEY='0x4AAAAAAGvhomAoXGmY_HA2';
const rawFetch=window.fetch.bind(window);
const ls=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const ss=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e};
const g=id=>document.getElementById(id);
const num=n=>Number(n||0).toLocaleString('ru-RU');
let did=ls('forge-did');
if(!did){did=window.crypto&&crypto.randomUUID?crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16)});ss('forge-did',did)}
let access=null,exp=0,usage=null,amode='up',pendingEmail='';
let captchaToken='',captchaWidget=null,captchaScriptPromise=null,captchaGeneration=0;

/* ---- вход и регистрация (Supabase Auth) ---- */
const authMsg=j=>{const m=String(j.error_description||j.msg||j.message||'');if(/token.*(expired|invalid)|otp.*(expired|invalid)|invalid.*token/i.test(m))return 'Код неверный или срок его действия истёк. Запросите новый код.';if(/too many requests|rate limit/i.test(m))return 'Слишком много попыток. Немного подождите и повторите.';return /invalid login/i.test(m)?'Неверная почта или пароль':(m||'Не удалось выполнить действие')};
async function gt(path,body){
  const r=await rawFetch(API+'/auth/v1/'+path,{method:'POST',headers:{'Content-Type':'application/json',apikey:PK},body:JSON.stringify(body)});
  const j=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(authMsg(j));
  return j;
}
function setSess(j){
  access=j.access_token;exp=Date.now()+(j.expires_in||3600)*1000;
  try{sessionStorage.setItem('forge-rt',j.refresh_token)}catch(e){}
}
async function login(email,pw,proof){setSess(await gt('token?grant_type=password',{email:email,password:pw,gotrue_meta_security:{captcha_token:proof}}))}
async function signup(email,pw,proof){
  const r=await rawFetch(FN+'/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:email,password:pw,captchaToken:proof})});
  const j=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error((j.error&&j.error.message)||'Не удалось зарегистрироваться');
  return j;
}
async function verifySignup(email,code){return gt('verify',{type:'email',email:email,token:code})}
async function resendSignup(email){return gt('resend',{type:'signup',email:email})}
function loadTurnstile(){
  const apiReady=()=>window.turnstile&&typeof window.turnstile.render==='function';
  // api.js is loaded with defer and its native load event has already fired here.
  // Calling turnstile.ready() after async/defer loading throws in Cloudflare's API.
  const waitUntilReady=api=>Promise.resolve(api);
  if(apiReady())return waitUntilReady(window.turnstile);
  if(window.__forgeTurnstileState==='error'){
    return Promise.reject(new Error('Браузер не смог загрузить challenges.cloudflare.com'));
  }
  if(window.__forgeTurnstileState==='loaded-no-api'){
    return Promise.reject(new Error('api.js загрузился, но Cloudflare не предоставил window.turnstile.render'));
  }
  if(!captchaScriptPromise){
    const script=document.getElementById('forge-turnstile-api');
    if(!script)return Promise.reject(new Error('В HTML не найден скрипт Cloudflare Turnstile'));
    captchaScriptPromise=new Promise((resolve,reject)=>{
      let settled=false;
      let timer=null;
      const cleanup=()=>{
        window.removeEventListener('forge-turnstile-loaded',onReady);
        window.removeEventListener('forge-turnstile-load-error',onError);
        if(timer!==null)clearTimeout(timer);
      };
      const fail=message=>{
        if(settled)return;
        settled=true;cleanup();reject(new Error(message));
      };
      const onReady=()=>{
        if(settled)return;
        const api=window.turnstile;
        if(!apiReady())return fail('Cloudflare сообщил о загрузке, но API turnstile.render недоступен');
        settled=true;cleanup();
        waitUntilReady(api).then(resolve,reject);
      };
      const onError=()=>fail('Браузер не смог загрузить challenges.cloudflare.com');
      window.addEventListener('forge-turnstile-loaded',onReady);
      window.addEventListener('forge-turnstile-load-error',onError);
      if(window.__forgeTurnstileState==='ready'||apiReady())onReady();
      else if(window.__forgeTurnstileState==='error')onError();
      else timer=setTimeout(()=>fail('Cloudflare не ответил за 15 секунд. Проверьте блокировку запросов к challenges.cloudflare.com.'),15000);
    }).catch(e=>{captchaScriptPromise=null;throw e});
  }
  return captchaScriptPromise;
}
function resetCaptcha(removeWidget=false){
  captchaToken='';
  if(removeWidget)captchaGeneration++;
  if(window.turnstile&&captchaWidget!==null){
    try{
      if(removeWidget)window.turnstile.remove(captchaWidget);
      else window.turnstile.reset(captchaWidget);
    }catch(e){
      console.warn('[Forge Turnstile] widget cleanup failed:',e);
    }
  }
  if(removeWidget)captchaWidget=null;
}
async function mountCaptcha(){
  if(amode==='verify'||!g('fg-captcha'))return;
  const generation=++captchaGeneration;
  const host=g('fg-captcha');
  host.textContent='Загружаем защиту Cloudflare…';
  try{
    const ts=await loadTurnstile();
    if(generation!==captchaGeneration||!dlg.open||amode==='verify')return;
    // A previous tab/modal may still own a widget ID. Remove it before
    // rendering a fresh instance into the current authentication form.
    if(captchaWidget!==null){
      ts.remove(captchaWidget);
      captchaWidget=null;
    }
    host.textContent='';
    const widgetId=ts.render(host,{
      sitekey:TURNSTILE_SITEKEY,
      theme:'dark',
      callback:t=>{
        if(generation!==captchaGeneration||captchaWidget===null)return;
        captchaToken=t;
        g('fg-er').textContent='';
        validateAuth();
      },
      'expired-callback':()=>{
        if(generation!==captchaGeneration)return;
        captchaToken='';
        validateAuth();
      },
      'error-callback':code=>{
        if(generation!==captchaGeneration)return true;
        captchaToken='';
        const c=String(code||'unknown');
        const descriptions={
          '110100':'неверный Sitekey',
          '110110':'Sitekey не найден или отключён',
          '110200':'домен Forge не разрешён для этого виджета',
          '110600':'время проверки истекло',
          '110620':'истекло время ожидания взаимодействия',
          '200100':'проблема времени устройства или кэша',
          '200500':'не загрузился iframe Cloudflare; возможна блокировка challenges.cloudflare.com',
          '400020':'Cloudflare отклонил параметры виджета или Sitekey',
          '400021':'регион Sitekey не совпадает с доменом скрипта',
          '400070':'виджет Turnstile отключён'
        };
        const reason=descriptions[c]||'Cloudflare не смог завершить проверку';
        console.error('[Forge Turnstile] error code:',c,'reason:',reason);
        g('fg-er').textContent='Ошибка Cloudflare '+c+': '+reason+'.';
        validateAuth();
        return true;
      },
      'unsupported-callback':()=>{
        if(generation!==captchaGeneration)return;
        captchaToken='';
        g('fg-er').textContent='Этот браузер не поддерживает необходимые функции Cloudflare Turnstile.';
        validateAuth();
      }
    });
    if(!widgetId)throw new Error('Cloudflare не создал виджет Turnstile');
    captchaWidget=widgetId;
    validateAuth();
  }catch(e){
    if(generation!==captchaGeneration)return;
    captchaToken='';
    captchaWidget=null;
    const reason=e&&e.message?String(e.message):String(e||'unknown');
    console.error('[Forge Turnstile] initialization failed:',e);
    host.textContent='Не удалось загрузить защиту Cloudflare.';
    g('fg-er').textContent='Не удалось запустить Cloudflare Turnstile: '+reason+'.';
    validateAuth();
  }
}

function logout(silent){
  access=null;exp=0;usage=null;
  try{sessionStorage.removeItem('forge-rt')}catch(e){}
  if(!silent)toast('Вы вышли из аккаунта');
  refresh();
}
async function token(){
  if(access&&exp-Date.now()>60000)return access;
  let r=null;try{r=sessionStorage.getItem('forge-rt')}catch(e){}
  if(!r){access=null;return null}
  try{setSess(await gt('token?grant_type=refresh_token',{refresh_token:r}))}catch(e){logout(true);return null}
  return access;
}

/* ---- интерфейс ---- */
let tt;
function toast(t){let e=g('fg-toast');if(!e){e=el('div','fg-toast');e.id='fg-toast';document.body.appendChild(e)}e.textContent=t;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),3500)}

const pill=el('div','fg');
pill.id='fg';pill.hidden=true;
const ptxt=el('span','fg-t'),pbtn=el('button','ghost sm fg-b');
pbtn.type='button';pill.appendChild(ptxt);pill.appendChild(pbtn);
const anchor=g('nk'),main=document.querySelector('main')||document.body;
if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(pill,anchor.nextSibling);else main.insertBefore(pill,main.firstChild);

const dlg=el('dialog','fg-dlg',`<form id='fg-form'><h2 id='fg-h'></h2>
<div class='fg-tabs' id='fg-tabs'><button type='button' data-m='in'>Вход</button><button type='button' data-m='up'>Регистрация</button></div>
<label id='fg-el' for='fg-e'>Почта</label><input id='fg-e' type='email' autocomplete='email' required>
<label id='fg-pl' for='fg-p'>Пароль (от 10 символов)</label><input id='fg-p' type='password' autocomplete='current-password' minlength='10' required>
<div id='fg-otp-box' hidden><label for='fg-otp'>Код подтверждения</label><input id='fg-otp' type='text' inputmode='numeric' autocomplete='one-time-code' maxlength='6' minlength='6' pattern='[0-9]{6}' placeholder='000000' disabled required><div class='acts'><button type='button' class='ghost' id='fg-back'>Назад</button><button type='button' class='ghost' id='fg-resend'>Отправить код повторно</button></div></div>
<div class='fg-captcha-wrap' id='fg-captcha-wrap'><div id='fg-captcha'></div></div>
<p class='fg-note' id='fg-n'></p><p class='fg-err' id='fg-er' role='alert'></p>
<div class='acts'><button type='button' class='ghost' id='fg-x'>Закрыть</button><button type='submit' class='primary' id='fg-s'></button></div></form>`);
dlg.id='fg-auth';document.body.appendChild(dlg);
const lim=el('dialog','fg-dlg',`<h2 id='fg-lh'></h2><p id='fg-lm'></p>
<div class='acts'><button type='button' class='ghost' id='fg-lc'>Закрыть</button><button type='button' class='ghost' id='fg-lk'>Подключить свой ключ</button><button type='button' class='primary' id='fg-lr'>Зарегистрироваться</button></div>`);
lim.id='fg-limit';document.body.appendChild(lim);

function validateAuth(){
  const email=g('fg-e'),password=g('fg-p'),code=g('fg-otp'),btn=g('fg-s');
  if(!email||!password||!code||!btn)return;
  btn.disabled=amode==='verify'
    ? !/^[0-9]{6}$/.test(code.value.trim())
    : !(email.checkValidity()&&password.checkValidity()&&!!captchaToken);
}
function fgMode(m){
  const changed=amode!==m;
  amode=m;
  const verify=m==='verify';
  g('fg-captcha-wrap').hidden=verify;
  if(changed||verify)resetCaptcha(true);
  g('fg-h').textContent=verify?'Подтверждение почты':(m==='up'?'Регистрация':'Вход');
  g('fg-s').textContent=verify?'Подтвердить':(m==='up'?'Зарегистрироваться':'Войти');
  g('fg-n').textContent=verify
    ? 'Введите 6-значный код из письма, отправленного на '+pendingEmail+'.'
    : (m==='up'?'Это бесплатно: после регистрации в день доступно больше токенов. Для входа потребуется подтвердить почту.':'');
  g('fg-pl').hidden=verify;
  g('fg-p').hidden=verify;
  g('fg-p').disabled=verify;
  g('fg-otp-box').hidden=!verify;
  g('fg-otp').disabled=!verify;
  g('fg-tabs').hidden=verify;
  g('fg-e').readOnly=verify;
  if(verify)g('fg-e').value=pendingEmail;
  g('fg-p').autocomplete=m==='up'?'new-password':'current-password';
  dlg.querySelectorAll('.fg-tabs button').forEach(b=>b.classList.toggle('on',b.dataset.m===m));
  g('fg-er').textContent='';
  validateAuth();
}
function openAuth(m){fgMode(m||'up');if(lim.open)lim.close();if(!dlg.open)dlg.showModal();g(amode==='verify'?'fg-otp':'fg-e').focus();if(amode!=='verify')mountCaptcha()}
function openLimit(e){
  const guest=(e.tier||(usage&&usage.tier))!=='user';
  g('fg-lh').textContent=e.reason==='global'?'Бесплатные запросы на сегодня закончились':'Дневной лимит исчерпан';
  g('fg-lm').textContent=e.message||'Лимит исчерпан.';
  g('fg-lr').hidden=!(guest&&e.reason==='subject');
  if(usage){usage.remaining=0;draw()}
  if(!lim.open)lim.showModal();
}
g('fg-form').addEventListener('submit',async e=>{
  e.preventDefault();
  const em=g('fg-e').value.trim(),pw=g('fg-p').value,btn=g('fg-s'),er=g('fg-er');
  const needsCaptcha=amode!=='verify';
  const proof=needsCaptcha&&captchaWidget!==null?captchaToken:'';
  er.textContent='';btn.disabled=true;
  if(needsCaptcha&&!proof){er.textContent='Пройдите проверку Cloudflare.';validateAuth();return;}
  try{
    if(amode==='verify'){
      const result=await verifySignup(em,g('fg-otp').value.trim());
      if(!result.access_token||!result.refresh_token)throw new Error('Почта подтверждена, но сессию получить не удалось. Войдите в аккаунт.');
      setSess(result);
      g('fg-otp').value='';
      pendingEmail='';
      dlg.close();
      toast('Почта подтверждена. Вы вошли в Forge.');
      await refresh();
      return;
    }
    if(amode==='up'){
      const result=await signup(em,pw,proof);
      if(result&&result.confirmation_required===false){
        if(!result.session||!result.session.access_token||!result.session.refresh_token)throw new Error('Аккаунт создан, но сессию получить не удалось. Войдите в аккаунт.');
        setSess(result.session);
        g('fg-p').value='';
        dlg.close();
        toast('Аккаунт создан. Вы вошли.');
        await refresh();
      }else{
        pendingEmail=em;
        g('fg-p').value='';
        fgMode('verify');
        toast('Код подтверждения отправлен на почту.');
        g('fg-otp').focus();
      }
      return;
    }
    await login(em,pw,proof);
    g('fg-p').value='';dlg.close();toast('Вы вошли.');await refresh();
  }catch(x){er.textContent=x.message||'Ошибка'}
  finally{if(needsCaptcha)resetCaptcha();validateAuth()}
});
['fg-e','fg-p'].forEach(id=>g(id).addEventListener('input',validateAuth));
g('fg-otp').addEventListener('input',()=>{
  g('fg-otp').value=g('fg-otp').value.replace(/[^0-9]/g,'').slice(0,6);
  validateAuth();
});
g('fg-back').addEventListener('click',()=>{
  pendingEmail='';
  g('fg-otp').value='';
  g('fg-e').readOnly=false;
  fgMode('up');
  mountCaptcha();
});
g('fg-resend').addEventListener('click',async()=>{
  const b=g('fg-resend'),er=g('fg-er');
  b.disabled=true;er.textContent='';
  try{
    await resendSignup(pendingEmail);
    toast('Новый код отправлен на почту.');
  }catch(x){er.textContent=x.message||'Не удалось отправить код'}
  finally{b.disabled=false}
});
dlg.querySelectorAll('.fg-tabs button').forEach(b=>b.addEventListener('click',()=>{fgMode(b.dataset.m);mountCaptcha()}));
g('fg-x').addEventListener('click',()=>dlg.close());
dlg.addEventListener('close',()=>resetCaptcha(true));
g('fg-lc').addEventListener('click',()=>lim.close());
g('fg-lr').addEventListener('click',()=>openAuth('up'));
g('fg-lk').addEventListener('click',()=>{lim.close();if(typeof openSettings==='function')openSettings()});

function draw(){
  const on=typeof cfg!=='undefined'&&cfg.provider==='forge';
  pill.hidden=!on;if(!on)return;
  ptxt.textContent='';
  if(!usage){ptxt.textContent='Бесплатный режим: без ключа и регистрации';pbtn.textContent='Войти';pbtn.onclick=()=>openAuth('in');return}
  const low=usage.remaining<=usage.limit*0.15,b=document.createElement('b');
  pill.classList.toggle('fg-low',low);
  if(usage.tier==='user'){
    b.textContent=usage.email||'Аккаунт';
    ptxt.appendChild(b);ptxt.appendChild(document.createTextNode(' · осталось '+num(usage.remaining)+' из '+num(usage.limit)+' токенов'));
    pbtn.textContent='Выйти';pbtn.onclick=()=>logout(false);
  }else{
    b.textContent=num(usage.remaining);
    ptxt.appendChild(document.createTextNode('Бесплатно, без ключа · осталось '));ptxt.appendChild(b);ptxt.appendChild(document.createTextNode(' из '+num(usage.limit)+' токенов'));
    pbtn.textContent=low?'Получить больше':'Войти';pbtn.onclick=()=>openAuth(low?'up':'in');
  }
}
async function refresh(){
  if(typeof cfg==='undefined'||cfg.provider!=='forge'){draw();return}
  try{
    const h={'X-Device-Id':did},t=await token();if(t)h.Authorization='Bearer '+t;
    const r=await rawFetch(FN+'/usage',{headers:h});
    if(r.ok)usage=await r.json();
  }catch(e){}
  draw();
}
function after(r){
  const rem=r.headers.get('x-forge-remaining'),lm=r.headers.get('x-forge-limit'),tr=r.headers.get('x-forge-tier');
  if(usage&&lm!==null){usage.limit=Number(lm);if(rem!==null)usage.remaining=Number(rem);if(tr)usage.tier=tr;draw()}
  if(r.status===402)r.clone().json().then(j=>openLimit((j&&j.error)||{})).catch(()=>openLimit({}));
}
window.fetch=async function(u,i){
  if(String(u).indexOf(FN+'/chat')===0){
    const h=Object.assign({},i&&i.headers,{'X-Device-Id':did}),t=await token();
    if(t)h.Authorization='Bearer '+t;
    let init=Object.assign({},i,{headers:h});
    try{
      const b=JSON.parse(init.body);
      if(b&&Array.isArray(b.messages)){
        b.messages=b.messages.filter(m=>m&&m.role!=='system');
        b.mode=mode;b.lang=g('lang')?g('lang').value:'cpp';b.level=g('lvl')?g('lvl').value:'brief';
        delete b.model;
        init.body=JSON.stringify(b);
      }
    }catch(e){}
    const r=await rawFetch(u,init);
    after(r);return r;
  }
  return rawFetch(u,i);
};

/* ---- режим по умолчанию ---- */
function useFree(){
  cfg=Object.assign({},cfg,{provider:'forge',url:FN+'/chat',model:'forge',key:'forge-free'});
  save();
  const nk=g('nk');if(nk)nk.hidden=true;
}
if(typeof PRESETS!=='undefined')PRESETS.forge={url:FN+'/chat',model:'forge'};
const sel=g('prov');
if(sel&&!sel.querySelector('option[value=forge]')){const o=el('option',null,'Forge Free (без ключа, бесплатно)');o.value='forge';sel.insertBefore(o,sel.firstChild)}
if(!cfg.key||cfg.provider==='forge')useFree();
const _explain=explain;explain=function(e){return e&&e.status===402&&e.message?e.message:_explain(e)};
const _acts=acts;acts=function(c){_acts(c);refresh()};
const _send=send;send=function(t){if(!cfg.key||cfg.provider==='forge')useFree();return _send(t)};
const form=g('form');
if(form){
  form.addEventListener('submit',()=>setTimeout(()=>{if(!cfg.key||cfg.provider==='forge')useFree();refresh()},0));
  const acts2=form.querySelector('.acts');
  if(acts2){
    const row=el('div','fg-priv',`<label class='fg-chk'><input type='checkbox' id='fg-nk'> Не запоминать ключ (до закрытия вкладки)</label><button type='button' class='ghost sm' id='fg-forget'>Забыть ключ и историю</button>`);
    form.insertBefore(row,acts2);
    const nk=g('fg-nk');nk.checked=ls('forge-nokeep')==='1';
    nk.addEventListener('change',()=>{ss('forge-nokeep',nk.checked?'1':'0');save()});
    g('fg-forget').addEventListener('click',()=>{
      try{['cpp-solver','forge-h','forge-c','forge-t'].forEach(k=>localStorage.removeItem(k));sessionStorage.removeItem('cpp-solver')}catch(e){}
      hist=[];drawHist();cfg=Object.assign({},cfg,{key:''});useFree();toast('Ключ и история удалены');refresh();
    });
  }
}
refresh();
})();
