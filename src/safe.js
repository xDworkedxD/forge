/* Forge (logic): в настройках нет наших адресов и ключей; свой ключ по умолчанию не запоминается */
(()=>{
const g=id=>document.getElementById(id),form=g('form');
if(!form||!g('prov'))return;
try{if(localStorage.getItem('forge-nokeep')===null)localStorage.setItem('forge-nokeep','1')}catch(e){}
const nkb=g('fg-nk');if(nkb){try{nkb.checked=localStorage.getItem('forge-nokeep')==='1'}catch(e){}}
let hint=g('fg-hint');
if(!hint){hint=document.createElement('p');hint.id='fg-hint';hint.className='fg-note';g('key').insertAdjacentElement('afterend',hint)}
function sync(blank){
  const f=g('prov').value==='forge';
  ['url','model'].forEach(id=>{const e=g(id),l=form.querySelector(`label[for='${id}']`);if(e)e.hidden=f;if(l)l.hidden=f});
  if(f&&blank){g('url').value='';g('model').value='';g('key').value=''}
  g('key').placeholder=f?'Свой ключ (необязательно)':'Вставьте ключ';
  hint.textContent=f?'Сейчас включён бесплатный режим Forge: ключ не нужен. Чтобы использовать свой ключ, вставьте его сюда.':'Ключ хранится только в вашем браузере и уходит напрямую выбранному сервису.';
}
const _os=openSettings;openSettings=function(){_os();sync(true)};
g('prov').addEventListener('change',()=>sync(true));
g('key').addEventListener('input',()=>setTimeout(()=>sync(false),0));
form.addEventListener('submit',e=>{
  if(g('prov').value==='forge'&&g('key').value.trim()){
    e.preventDefault();e.stopImmediatePropagation();
    hint.textContent='Ключ не распознан автоматически. Выберите в списке сервис, которому он принадлежит.';
  }
},true);
})();
