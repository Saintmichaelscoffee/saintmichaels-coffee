/* Shopify Storefront Cart API. Do not log the checkout URL or cart key. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SMCShopCart=api;
})(globalThis,()=>{
 const host='g1gzkr-fe.myshopify.com', endpoint='https://'+host+'/api/2026-10/graphql.json';
 const variants={ag:'67784669987051',aw:'68979120963819',sg:'67784671658219',sw:'68979120996587'};
 const handles={ag:'answer-the-call-organic-espresso-12-oz',aw:'answer-the-call-organic-espresso-whole-bean-12-oz',sg:'stand-watch-single-origin-organic-12-oz',sw:'stand-watch-organic-peru-whole-bean-12-oz'};
 const plans={m:'gid://shopify/SellingPlan/11806703851',b:'gid://shopify/SellingPlan/11806736619'};
 const makeLines=(selection,refAttrs=[])=>Object.entries(selection).map(([id,quantity])=>{
  const [sku,count,cadence='m',...extra]=id.split(':');
  if(!Object.hasOwn(variants,sku)||!Object.hasOwn(plans,cadence)||extra.length||(cadence==='b'&&(sku.endsWith('w')||!count||Number(count)>2))||!Number.isInteger(quantity)||quantity<1||quantity>99||(count&&(![1,2,3,5].includes(Number(count))||String(quantity)!==count)))throw Error('Invalid cart selection.');
  return {merchandiseId:'gid://shopify/ProductVariant/'+variants[sku],quantity,...(count?{sellingPlanId:plans[cadence]}:{}),...(refAttrs.length?{attributes:refAttrs}:{})};
 });
 const key=line=>Object.keys(variants).find(k=>line.merchandise.id==='gid://shopify/ProductVariant/'+variants[k])+(line.sellingPlanAllocation?':'+line.quantity+(line.sellingPlanAllocation.sellingPlan.id===plans.b?':b':''):'');
 function campaignAttrs(meta){
  const out=[];try{const allowed=['utm_source','utm_medium','utm_campaign','utm_id','utm_content','utm_term'];const p=new URL(meta).searchParams;for(const k of allowed){const v=p.get(k);if(v&&/^[a-z0-9_ .~-]{1,100}$/i.test(v))out.push({key:k,value:v});}}catch{}return out;
 }
 async function price(selection,{attrs=[],refAttrs=[],fetcher=fetch}={}){
  const lines=makeLines(selection,refAttrs);
  if(!lines.length)return {lines:{},subtotal:0,checkoutUrl:null,delayed:{}};
  const query=`mutation ShopCart($input:CartInput!){cartCreate(input:$input){userErrors{code field} warnings{code} cart{totalQuantity checkoutUrl cost{subtotalAmount{amount currencyCode}} lines(first:12){nodes{quantity merchandise{... on ProductVariant{id currentlyNotInStock}} sellingPlanAllocation{sellingPlan{id}} cost{totalAmount{amount currencyCode}}}}}}}`;
  const res=await fetcher(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,variables:{input:{lines,attributes:attrs}}}),credentials:'omit',signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw Error('Could not reach Shopify.');
  const data=await res.json(),payload=data.data?.cartCreate,c=payload?.cart;
  if(data.errors?.length||!c||payload.userErrors.length||payload.warnings.length||c.lines.nodes.length!==lines.length)throw Error('Shopify could not confirm every item.');
  const subtotal=c.cost.subtotalAmount;
  if(subtotal.currencyCode!=='USD')throw Error('Unexpected cart currency.');
  const measured={},delayed={};for(const l of c.lines.nodes){const id=key(l);if(!Object.hasOwn(selection,id)||selection[id]!==l.quantity||l.cost.totalAmount.currencyCode!=='USD')throw Error('Shopify returned a different quantity or plan.');measured[id]=Math.round(Number(l.cost.totalAmount.amount)*100);delayed[id]=Boolean(l.merchandise.currentlyNotInStock);}
  if(Object.keys(measured).length!==Object.keys(selection).length)throw Error('Shopify returned a different cart.');
  const url=new URL(c.checkoutUrl);if(url.protocol!=='https:'||![host,'shop.app'].includes(url.hostname)||url.username||url.password)throw Error('Unexpected checkout destination.');
  return{lines:measured,delayed,subtotal:Math.round(Number(subtotal.amount)*100),checkoutUrl:url.href};
 }
 return{makeLines,price,handles,host,campaignAttrs};
});
