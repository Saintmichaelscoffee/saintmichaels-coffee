/* Optional Meta advertising measurement on the public storefront only.
 * Shopify remains the sole source of Purchase and checkout events. No advanced matching. */
(()=>{
 'use strict';
 const ID='1435065888050023', KEY='smc_meta_measurement_v1';
 const domains=new Set(['saintmichaelscoffee.com','www.saintmichaelscoffee.com']);
 const routes=new Set(['/','/index.html','/shop.html']);
 const campaignKeys=new Set(['utm_source','utm_medium','utm_campaign','utm_id','utm_content','utm_term']);
 const validCampaign=v=>/^[a-z0-9_ .~-]{1,100}$/i.test(v)&&!/[0-9][\d .-]{6,}[0-9]/.test(v);
 const validClick=v=>/^[a-zA-Z0-9_-]{1,256}$/.test(v);
 function safePage(value){
  try{const u=new URL(value);return u.protocol==='https:'&&domains.has(u.hostname)&&routes.has(u.pathname)&&!u.username&&!u.password&&!u.hash&&Array.from(u.searchParams).every(([k,v])=>campaignKeys.has(k)?validCampaign(v):k==='fbclid'?validClick(v):false);}catch{return false;}
 }
 function safeReferrer(){
  if(!document.referrer)return true;
  try{const u=new URL(document.referrer);return domains.has(u.hostname)?safePage(u.href):u.protocol==='https:'&&u.pathname==='/'&&!u.search&&!u.hash&&!u.username&&!u.password;}catch{return false;}
 }
 if(!domains.has(location.hostname)||!routes.has(location.pathname))return;
 const blocked=()=>navigator.globalPrivacyControl===true||window.Shopify?.customerPrivacy?.currentVisitorConsent?.()?.marketing==='no';
 let loaded=false,pageSent=false,choice=null;
 try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s?.until>Date.now()&&typeof s.allowed==='boolean')choice=s.allowed;}catch{}
 const permitted=()=>choice===true&&!blocked()&&safePage(location.href)&&safeReferrer();
 function start(){
  if(!permitted())return false;
  if(!loaded){
   if(typeof window.fbq==='function')return false; // don't create a duplicate pixel
   const n=window.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments);};
   if(!window._fbq)window._fbq=n;
   n.push=n;n.loaded=true;n.version='2.0';n.queue=[];
   n('consent','grant');n('set','autoConfig',false,ID);n('init',ID);
   const script=document.createElement('script');script.async=true;script.src='https://connect.facebook.net/en_US/fbevents.js';
   script.referrerPolicy='no-referrer';document.head.append(script);loaded=true;
  } else window.fbq('consent','grant');
  if(!pageSent){window.fbq('track','PageView');pageSent=true;}
  return true;
 }
 function revoke(){
  if(loaded)window.fbq('consent','revoke');pageSent=false;
  for(const name of ['_fbp','_fbc']){
   document.cookie=name+'=; Max-Age=0; Path=/; Secure; SameSite=Lax';
   document.cookie=name+'=; Max-Age=0; Path=/; Domain=.saintmichaelscoffee.com; Secure; SameSite=Lax';
  }
 }
 function apply(allowed){choice=allowed&&!blocked();try{localStorage.setItem(KEY,JSON.stringify({allowed:choice,until:Date.now()+30*864e5}));}catch{choice=false;}if(choice)start();else revoke();render();}
 const products={ag:{id:'67784669987051',price:1999},aw:{id:'68979120963819',price:1999},sg:{id:'67784671658219',price:2049},sw:{id:'68979120996587',price:2049}};
 function track(name,key,q=1){
  if(!['ViewContent','AddToCart'].includes(name)||!Object.hasOwn(products,key)||!Number.isSafeInteger(q)||q<1||q>99||!start())return;
  const p=products[key];window.fbq('track',name,{content_ids:[p.id],content_type:'product',contents:[{id:p.id,quantity:q,item_price:p.price/100}],currency:'USD',value:p.price*q/100});
 }
 // Retain validated click/campaign parameters only for consented checkout handoff.
 // Do not send browser cookies or customer identity to Shopify; do not alter cart keys.
 function checkoutURL(value){
  if(!permitted())return value;
  try{const url=new URL(value),page=new URL(location.href);if(url.protocol!=='https:'||!['g1gzkr-fe.myshopify.com','shop.app'].includes(url.hostname)||url.username||url.password)return value;
   for(const [k,v] of page.searchParams){if((k==='fbclid'?validClick(v):campaignKeys.has(k)&&validCampaign(v))&&!url.searchParams.has(k))url.searchParams.set(k,v);}
   return url.href;
  }catch{return value;}
 }
 window.SMCMeta=Object.freeze({view:key=>track('ViewContent',key),add:(key,q)=>track('AddToCart',key,q),checkoutURL});
 const button=document.createElement('button');button.type='button';button.className='referral-preferences';button.textContent='Ad measurement preferences';
 const dialog=document.createElement('dialog');dialog.className='referral-dialog';dialog.setAttribute('aria-labelledby','meta-measure-heading');
 dialog.innerHTML='<h2 id="meta-measure-heading">AD MEASUREMENT PREFERENCES</h2><p>Optional advertising measurement helps us understand whether Facebook or Instagram ads lead to coffee purchases. If you allow it, Meta can receive page and product views, cart actions, device and cookie identifiers, and ad click information. Shopping works either way. Shopify has its own checkout privacy choices.</p><p><a href="/privacy.html">Privacy policy</a></p><div class="referral-actions"><button type="button" data-meta-choice="allow">ALLOW MEASUREMENT</button><button type="button" data-meta-choice="decline">DECLINE / WITHDRAW</button><button type="button" data-meta-close>CLOSE</button></div><p class="referral-status" role="status"></p>';
 // Small, non-blocking notice only for an ad landing; no changes to shopping controls.
 const notice=document.createElement('aside');notice.className='smc-meta-notice';notice.setAttribute('aria-label','Optional advertising measurement');
 notice.innerHTML='<span>Allow optional Facebook and Instagram ad measurement? You can shop either way. <a href="/privacy.html">Privacy</a></span><div><button type="button" data-meta-choice="allow">Allow</button><button type="button" data-meta-choice="decline">Decline</button></div>';
 const isAdLanding=()=>{const p=new URL(location.href).searchParams;return p.has('fbclid')||(p.get('utm_medium')==='paid_social'&&/^(facebook|instagram|fb|ig|msg|an)$/i.test(p.get('utm_source')||''));};
 function render(){
  const status=dialog.querySelector('[role="status"]');status.textContent=blocked()?'Your privacy signal keeps ad measurement off.':choice===true?'Ad measurement allowed on eligible storefront pages.':choice===false?'Ad measurement declined.':'Ad measurement is off unless you allow it.';
  dialog.querySelector('[data-meta-choice=allow]').disabled=blocked();
  notice.hidden=choice!==null||blocked()||!safePage(location.href)||!safeReferrer()||!isAdLanding();
 }
 button.addEventListener('click',()=>{render();dialog.showModal();});
 for(const el of [dialog,notice])el.addEventListener('click',event=>{const action=event.target.closest('[data-meta-choice]');if(action)apply(action.dataset.metaChoice==='allow');if(event.target.closest('[data-meta-close]')){dialog.close();button.focus();}});
 addEventListener('storage',event=>{if(event.key===KEY){try{const s=JSON.parse(event.newValue||'null');choice=s?.until>Date.now()?s.allowed===true:null;}catch{choice=null;}if(permitted())start();else revoke();render();}});
 document.addEventListener('visitorConsentCollected',()=>{if(blocked())revoke();else start();render();});
 document.body.append(button,dialog,notice);
 // The same first-party stylesheet is already used by referral preferences.
 render();if(permitted())start();else if(blocked()||choice===false)revoke();
})();
