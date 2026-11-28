(()=>{
const form=document.getElementById('subscription-selection');if(!form)return;
const variants={espresso:'67784669987051',watch:'67784671658219'};const bagCounts=new Set(['1','2','3','4','5']);
const coffee=document.getElementById('subscription-coffee'),plan=form.elements.selling_plan,error=document.getElementById('subscription-error');let busy=false;
// Shopify redirects cart/add to return_to without preserving the action query.
// Carry Google's existing, short-lived linker through that redirect; create no IDs.
form.addEventListener('formdata',event=>{
event.formData.delete('delivery_frequency');
try{
const action=new URL(form.action,location.href),linker=action.searchParams.get('_gl');
if(action.origin!=='https://g1gzkr-fe.myshopify.com'||action.pathname!=='/cart/add'||event.formData.get('return_to')!=='/checkout')return;
if(linker&&linker.length<=4096&&!/[\u0000-\u0020\u007f]/.test(linker)){
const checkout=new URL('/checkout',action);checkout.searchParams.set('_gl',linker);event.formData.set('return_to',checkout.pathname+checkout.search);
}
}catch{/* Missing or malformed decoration leaves the original checkout path unchanged. */}
});
const checkout=form.querySelector('.subscription-checkout'),summary=document.getElementById('subscription-summary');
const unitCents={espresso:2184,watch:2232};
const price=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const groups=[...form.querySelectorAll('[data-frequency]')];
function updateSelection(){
const frequency=form.querySelector('[name="delivery_frequency"]:checked')?.value;
const group=groups.find(item=>item.dataset.frequency===frequency);
for(const item of groups){
const hidden=item!==group;
item.hidden=hidden;item.disabled=hidden;
if(hidden)for(const choice of item.querySelectorAll('[name="subscription_choice"]'))choice.checked=false;
}
const selected=group?.querySelector('[name="subscription_choice"]:checked');
plan.value=selected?.dataset.plan||'';
checkout.dataset.bags=selected?.dataset.bags||'';
if(!Object.hasOwn(variants,coffee.value)){summary.textContent='Choose your coffee to see your delivery price.';return;}
if(!frequency){summary.textContent='Choose your delivery frequency. Monthly is a good place to start.';return;}
if(!selected){summary.textContent='Choose the number of bags. Start with 1 bag if you’re new to our coffee.';return;}
const bags=Number(selected.dataset.bags);
const schedule=frequency==='11806703851'?'every month':'every 2 weeks';
const name=coffee.options[coffee.selectedIndex].textContent;
summary.textContent=name+': '+bags+' '+(bags===1?'bag':'bags')+' '+schedule+' · estimated '+price.format(bags*unitCents[coffee.value]/100)+' per delivery before shipping and tax. Renews automatically. Skip, pause, or cancel online.';
}
// Product links select only coffee, never a recurring schedule or an order.
const requestedCoffee=new URLSearchParams(location.search).get('coffee');
if(Object.hasOwn(variants,requestedCoffee))coffee.value=requestedCoffee;
form.addEventListener('change',()=>{error.hidden=true;coffee.removeAttribute('aria-invalid');updateSelection();});
form.addEventListener('submit',event=>{
if(busy){event.preventDefault();return;}
const button=event.submitter,oneTime=button?.dataset.purchase==='one-time';
updateSelection();
const bags=button?.dataset.bags;
const validPlan=plan.value==='11806703851'||(plan.value==='11806736619'&&Number(bags)<=2);
if(!variants[coffee.value]||!bagCounts.has(bags)||(!oneTime&&!validPlan)){
event.preventDefault();error.textContent=!variants[coffee.value]?'Choose your coffee before continuing.':'Choose a bag quantity and delivery schedule before continuing.';error.hidden=false;
if(!variants[coffee.value]){coffee.setAttribute('aria-invalid','true');coffee.focus();}else (form.querySelector('[data-frequency]:not([hidden]) [name="subscription_choice"]')||form.querySelector('[name="delivery_frequency"]')).focus();return;
}
form.elements.id.value=variants[coffee.value];form.elements.quantity.value=bags;plan.disabled=oneTime;form.dataset.bags=bags;
busy=true;form.querySelectorAll('button').forEach(b=>b.disabled=true);
});
addEventListener('pageshow',()=>{busy=false;plan.disabled=false;form.querySelectorAll('button').forEach(b=>b.disabled=false);updateSelection();});
updateSelection();
})();
