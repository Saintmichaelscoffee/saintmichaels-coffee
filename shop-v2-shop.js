'use strict';
const {price,handles,host,campaignAttrs}=window.SMCShopCart;
const items = {
 ag:{name:'Answer the Call',format:'Ground',image:'/shop-v2-answer-ground.webp',cents:1999},
 aw:{name:'Answer the Call',format:'Whole Bean',image:'/shop-v2-answer-whole.webp',cents:1999,back:true},
 sg:{name:'Stand Watch',format:'Ground',image:'/shop-v2-stand-ground.webp',cents:2049},
 sw:{name:'Stand Watch',format:'Whole Bean',image:'/shop-v2-stand-whole.webp',cents:2049,back:true}
};
const counts=[1,2,3,5], savings=n=>n===1?5:10;
const usd = x => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(x/100);
const quantity = x => Math.max(1, Math.min(99, Number.isInteger(x) ? x : 1));
const d=document.querySelector('#shop-dialog'), panel=document.querySelector('#panel');
let cart={};let confirmed=null;let busy=false;let source=null;
const itemKey=id=>id.split(':')[0];
const planSize=id=>Number(id.split(':')[1])||0;
const fortnight=id=>id.endsWith(':b');
try {
 const saved=JSON.parse(sessionStorage.getItem('smc-public-shop-cart-v1'));
 for (const [id,q] of Object.entries(saved||{})){const k=itemKey(id), n=planSize(id);if(!Object.hasOwn(items,k))continue;
 if(id===k&&Number.isInteger(q)&&q>0)cart[id]=quantity(q);
 else if(counts.includes(n)&&(id===k+':'+n||id===k+':'+n+':b'&&!items[k].back&&n<=2)&&q===n)cart[id]=q;}
} catch {}
function update(){document.querySelector('#count').textContent=Object.values(cart).reduce((x,y)=>x+y,0);try{sessionStorage.setItem('smc-public-shop-cart-v1',JSON.stringify(cart));}catch{}}
function open(html,focus){panel.innerHTML=html;if(!d.open){source=document.activeElement;d.showModal();}panel.querySelector(focus||'h2').focus();}
function close(){d.close();}
d.addEventListener('close',()=>source?.focus());
d.addEventListener('click',e=>{if(e.target===d)close();});
document.querySelector('#close').onclick=close;
function pick(k){
 if(busy)return;
 window.SMCMeta?.view(k);
 const p=items[k];let q=1, n=1, subscription=false, biweekly=false;
 open(`<h2 id="panel-title" tabindex="-1">Choose your coffee</h2><div class="pick"><img src="${p.image}" alt=""><div><strong>${p.name} · ${p.format}</strong><p class="subtle">12 oz · ${usd(p.cents)} per bag</p></div></div>
 <fieldset class="purchase"><legend>Purchase option</legend><label class="choice"><input type="radio" name="purchase" value="once" checked><strong>Buy once</strong></label><label class="choice"><input type="radio" name="purchase" value="sub"><strong>Subscribe &amp; Save <span class="save">up to 10%</span></strong></label></fieldset>
 <div id="options"></div><button class="primary full" id="add" type="button">Add to Cart</button>`);
 const options=panel.querySelector('#options'), add=panel.querySelector('#add');
 const setPrice=()=>{add.textContent='Add to Cart';};
 const draw=()=>{
  if(subscription){
   options.innerHTML=`${p.back?'':`<fieldset class="plans"><legend>Delivery frequency</legend><label class="choice"><input type="radio" name="frequency" value="monthly" ${biweekly?'':'checked'}>Monthly</label><label class="choice"><input type="radio" name="frequency" value="biweekly" ${biweekly?'checked':''}>Every 2 weeks</label></fieldset>`}<fieldset class="plans"><legend>Bags per delivery</legend>${(biweekly?[1,2]:counts).map(i=>`<label class="choice"><input type="radio" name="bags" value="${i}" ${i===n?'checked':''}><span><strong>${i} ${i===1?'bag':'bags'}</strong><br><small class="save">Save ${savings(i)}%</small></span></label>`).join('')}</fieldset><p class="subtle plan-note">Subscription savings don’t stack with other discounts.</p>`;
   options.querySelectorAll('[name="frequency"]').forEach(el=>el.onchange=()=>{biweekly=el.value==='biweekly';if(biweekly&&n>2)n=1;draw();options.querySelector('[name="frequency"]:checked')?.focus();});
   options.querySelectorAll('[name="bags"]').forEach(el=>el.onchange=()=>{n=Number(el.value);setPrice();});
  } else {
   options.innerHTML='<strong>Quantity</strong><div class="step"><button id="minus" type="button" aria-label="Decrease quantity">−</button><output id="qty" aria-live="polite"></output><button id="plus" type="button" aria-label="Increase quantity">+</button></div>';
   const minus=options.querySelector('#minus'), plus=options.querySelector('#plus');
   const step=()=>{options.querySelector('#qty').textContent=q;minus.disabled=q===1;plus.disabled=q===99;setPrice();};
   minus.onclick=()=>{q=quantity(q-1);step();};plus.onclick=()=>{q=quantity(q+1);step();};step();
  }
  setPrice();
 };
 panel.querySelectorAll('[name="purchase"]').forEach(el=>el.onchange=()=>{subscription=el.value==='sub';draw();});
 add.onclick=async()=>{
  if(busy)return;
  const next={...cart};
  if(subscription){for(const i of counts){delete next[k+':'+i];delete next[k+':'+i+':b'];}next[k+':'+n+(biweekly?':b':'')]=n;}
  else {const available=99-(next[k]||0);if(q>available){showError('Your cart can hold up to 99 one-time bags of this coffee.');return;}next[k]=(next[k]||0)+q;}
  busy=true;add.disabled=true;add.textContent='Checking with Shopify…';
  try{confirmed=await quote(next);const increase=subscription?Math.max(0,n-Object.keys(cart).filter(id=>itemKey(id)===k&&planSize(id)).reduce((sum,id)=>sum+cart[id],0)):q;cart=next;update();if(increase)window.SMCMeta?.add(k,increase);if(d.open)showCart('Added to your cart');}
  catch{if(d.open&&panel.contains(add))showError('Could not add this bag right now. Please try again.',k);}
  finally{busy=false;add.disabled=false;setPrice();}

 };draw();
}
function showError(message,k){
 let p=panel.querySelector('.cart-problem');if(!p){p=document.createElement('p');p.className='cart-problem';p.setAttribute('role','alert');panel.append(p);}
 p.textContent=message;
 if(k){const a=document.createElement('a');a.href='https://'+host+'/products/'+handles[k];a.textContent=' Open the Shopify product page';p.append(a);}
}
function quote(selection){
 const affiliate=window.SMCAffiliate?.cartAttributes?.()??[], consent=window.SMCReferralConsent?.basis?.();
 const refAttrs=affiliate.length&&['affiliate-v1','affiliate-us-optout-v1'].includes(consent)?[{key:'_smc_ref',value:affiliate[0].value},{key:consent==='affiliate-v1'?'_smc_ref_consent':'_smc_ref_policy',value:consent}]:[];
 const attrs=[...affiliate,...campaignAttrs(window.SMCAnalyticsMetadata?.context()?.page_location)];
 return price(selection,{attrs,refAttrs});
}
function showCart(title='Your cart'){
 const keys=Object.keys(cart), measured=confirmed?.lines||{};
 const monthly=keys.filter(k=>planSize(k)&&!fortnight(k)).reduce((s,k)=>s+(measured[k]??0),0);
 const biweeklyTotal=keys.filter(fortnight).reduce((s,k)=>s+(measured[k]??0),0);
 open(`<h2 id="panel-title" tabindex="-1">${title}</h2>
 ${keys.map(id=>{const p=items[itemKey(id)], n=planSize(id);return `<div class="line"><div><strong>${p.name}</strong><small>${p.format} · ${cart[id]} ${cart[id]===1?'bag':'bags'}</small><small>${n?(fortnight(id)?'Subscription every 2 weeks':'Monthly subscription'):'One-time purchase'}</small>${confirmed?.delayed[id]?'<small class="save">Ships when our next batch arrives.</small>':''}</div><strong>${Object.hasOwn(measured,id)?usd(measured[id]):'…'}</strong><button class="remove" data-remove="${id}" aria-label="Remove ${p.name} ${p.format} ${n?'subscription':'one-time purchase'}" type="button">Remove</button></div>`;}).join('')}
 ${keys.length?`<div class="money"><strong>${keys.some(planSize)?'First order subtotal':'Subtotal'}</strong><strong>${confirmed?usd(confirmed.subtotal):'Checking…'}</strong></div>${monthly?`<p class="subtle">Estimated monthly merchandise: ${usd(monthly)}.</p>`:''}${biweeklyTotal?`<p class="subtle">Estimated merchandise every 2 weeks: ${usd(biweeklyTotal)}.</p>`:''}${monthly||biweeklyTotal?'<p class="subtle">Review renewal charges, shipping and tax at checkout.</p>':''}`:'<p>Your cart is empty.</p>'}
 <div class="actions cart-actions"><button id="keep" class="secondary" type="button">Keep Shopping</button>${keys.length?'<button id="checkout" class="primary" type="button">Checkout</button>':''}</div>`);
 panel.querySelector('#keep').onclick=close;
 const checkout=panel.querySelector('#checkout');
 if(checkout){checkout.disabled=!confirmed;checkout.onclick=async()=>{
  if(busy)return;busy=true;checkout.disabled=true;
  try{const latest=await quote(cart);if(d.open&&panel.contains(checkout)&&latest.checkoutUrl)location.assign(window.SMCMeta?.checkoutURL(latest.checkoutUrl)||latest.checkoutUrl);}
  catch{if(d.open&&panel.contains(checkout))showError('Could not open checkout. Your selections are still here. Please try again.');}
  finally{busy=false;checkout.disabled=false;}
 };}
 panel.querySelectorAll('[data-remove]').forEach(el=>el.onclick=async()=>{
  if(busy)return;busy=true;el.disabled=true;const next={...cart};delete next[el.dataset.remove];
  try{confirmed=await quote(next);cart=next;update();if(d.open)showCart();}
  catch{if(d.open)showError('Could not update your cart. Please try again.');}
  finally{busy=false;el.disabled=false;}
 });
}
document.querySelectorAll('[data-pick]').forEach(el=>el.onclick=()=>pick(el.dataset.pick));
document.querySelector('#view-cart').onclick=async()=>{
 showCart();if(!Object.keys(cart).length||busy)return;
 busy=true;try{confirmed=await quote(cart);if(d.open&&panel.querySelector('#checkout'))showCart();}
 catch{if(d.open)showError('Could not load current prices. Close and reopen Cart to retry.');}
 finally{busy=false;}
};
update();
document.querySelectorAll('.bag-turn').forEach(button=>{
 button.addEventListener('click',()=>{
  const back=button.classList.toggle('is-back');
  button.setAttribute('aria-label','Show '+(back?'front':'back')+' of '+button.dataset.bag+' bag');
  button.querySelector('.turn-hint').lastChild.textContent=back?' View front':' View back';
 });
});
