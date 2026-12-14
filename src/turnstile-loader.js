/* Load Turnstile from an external same-origin script so the site's strict CSP
   does not need to allow inline JavaScript. Attach listeners before appending
   Cloudflare's API script so neither load nor error can be missed. */
(function(){
  window.__forgeTurnstileState='loading';
  var script=document.createElement('script');
  script.id='forge-turnstile-api';
  script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  script.async=true;
  script.addEventListener('load',function(){
    window.__forgeTurnstileState=window.turnstile&&typeof window.turnstile.render==='function'?'ready':'loaded-no-api';
    window.dispatchEvent(new Event('forge-turnstile-loaded'));
  },{once:true});
  script.addEventListener('error',function(){
    window.__forgeTurnstileState='error';
    window.dispatchEvent(new Event('forge-turnstile-load-error'));
  },{once:true});
  document.head.appendChild(script);
})();
