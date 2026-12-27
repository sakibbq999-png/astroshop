import { neon } from '@neondatabase/serverless';
import { randomUUID, createHmac, timingSafeEqual } from 'node:crypto';
const db=()=>{if(!process.env.DATABASE_URL)throw Error('DATABASE_URL missing');return neon(process.env.DATABASE_URL)};
const clean=(v,n=500)=>String(v??'').trim().slice(0,n);
const money=n=>Number(Number(n).toFixed(2));
const sign=s=>createHmac('sha256',process.env.ADMIN_SESSION_SECRET||'unset').update(s).digest('hex');
const cookie=(s,max)=>`astro_admin=${s}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${max}`;
function isAdmin(req){
 const raw=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('astro_admin='))?.slice(12);
 if(!raw)return false;const [exp,sig]=raw.split('.');
 if(!exp||Number(exp)<Date.now())return false;
 try{return timingSafeEqual(Buffer.from(sig),Buffer.from(sign(exp)))}catch{return false}
}
async function sendTelegram(text){
 const token=process.env.TELEGRAM_BOT_TOKEN,chat=process.env.TELEGRAM_CHAT_ID;
 if(!token||!chat)throw Error('Telegram not configured');
 const r=await fetch(`https://api.telegram.org/bot${token}/sendMessage`,{
  method:'POST',headers:{'content-type':'application/json'},
  body:JSON.stringify({chat_id:chat,text,disable_web_page_preview:true})
 });
 const d=await r.json();if(!r.ok||!d.ok)throw Error('Telegram delivery failed');
}
export default async function handler(req,res){
 const u=new URL(req.url,`https://${req.headers.host||'localhost'}`);
 const p=u.pathname.replace(/^\/api\/?/,'');
 try{
  if(req.method==='GET'&&p==='health')return res.status(200).json({ok:true,service:'ASTRO SHOP'});
  if(req.method==='GET'&&p==='products'){
   const products=await db()`SELECT id,name,description,category,image_url,price_bdt,price_usd,stock FROM products WHERE active=TRUE ORDER BY created_at DESC`;
   return res.status(200).json({products});
  }
  if(req.method==='POST'&&p==='orders'){
   const b=req.body||{};const name=clean(b.name,100),phone=clean(b.phone,30),address=clean(b.address,700);
   const currency=b.currency==='USD'?'USD':'BDT';
   const payment=['Cash on Delivery','bKash','Nagad'].includes(b.paymentMethod)?b.paymentMethod:'Cash on Delivery';
   if(!name||!phone||!address||!Array.isArray(b.items)||!b.items.length||b.items.length>25)return res.status(400).json({error:'Valid customer details and cart are required.'});
   const ids=[...new Set(b.items.map(x=>Number(x.id)).filter(Number.isSafeInteger))];
   const sql=db();const rows=await sql`SELECT id,name,price_bdt,price_usd,stock FROM products WHERE active=TRUE AND id=ANY(${ids})`;
   const map=new Map(rows.map(x=>[String(x.id),x]));const items=[];
   for(const x of b.items){const product=map.get(String(Number(x.id))),qty=Math.max(1,Math.min(20,Math.floor(Number(x.quantity)||1)));
    if(!product||Number(product.stock)<qty)return res.status(409).json({error:'A product is unavailable or stock is insufficient.'});
    const price=money(currency==='USD'?product.price_usd:product.price_bdt);
    items.push({id:Number(product.id),name:product.name,quantity:qty,unitPrice:price,lineTotal:money(price*qty)});
   }
   const subtotal=money(items.reduce((s,x)=>s+x.lineTotal,0));
   const delivery=Number(currency==='USD'?(process.env.DELIVERY_FEE_USD||0.75):(process.env.DELIVERY_FEE_BDT||80));
   const total=money(subtotal+delivery),id='AST-'+Date.now().toString(36).toUpperCase()+'-'+randomUUID().slice(0,6).toUpperCase();
   await sql`INSERT INTO orders(id,customer_name,phone,address,note,currency,subtotal,delivery_fee,total,payment_method,items)
    VALUES(${id},${name},${phone},${address},${clean(b.note,500)},${currency},${subtotal},${delivery},${total},${payment},${JSON.stringify(items)}::jsonb)`;
   for(const item of items)await sql`UPDATE products SET stock=stock-${item.quantity} WHERE id=${item.id} AND stock>=${item.quantity}`;
   const fmt=n=>currency==='USD'?'$'+Number(n).toFixed(2):'৳'+Number(n).toFixed(2);
   const msg=['🛍️ NEW ASTRO SHOP ORDER','',`Order: ${id}`,`Customer: ${name}`,`Phone: ${phone}`,`Address: ${address}`,`Note: ${clean(b.note,500)||'—'}`,'','Products:',...items.map(x=>`• ${x.name} × ${x.quantity} — ${fmt(x.lineTotal)}`),'',`Subtotal: ${fmt(subtotal)}`,`Delivery: ${fmt(delivery)}`,`TOTAL: ${fmt(total)}`,`Currency: ${currency}`,`Payment: ${payment}`].join('\n');
   try{await sendTelegram(msg);await sql`UPDATE orders SET telegram_sent=TRUE WHERE id=${id}`;}
   catch{return res.status(502).json({error:'Order saved but Telegram notification failed. Contact the shop with order ID '+id,orderId:id});}
   return res.status(201).json({ok:true,orderId:id});
  }
  if(req.method==='POST'&&p==='admin/login'){
   const b=req.body||{};if(!process.env.ADMIN_PASSWORD||!process.env.ADMIN_SESSION_SECRET)return res.status(503).json({error:'Admin credentials not configured'});
   const a=Buffer.from(String(b.password||'')),z=Buffer.from(process.env.ADMIN_PASSWORD);let ok=false;
   try{ok=a.length===z.length&&timingSafeEqual(a,z)}catch{}
   if(!ok)return res.status(401).json({error:'Incorrect password'});
   const exp=String(Date.now()+28800000);res.setHeader('Set-Cookie',cookie(exp+'.'+sign(exp),28800));return res.status(200).json({ok:true});
  }
  if(p.startsWith('admin/')){
   if(!isAdmin(req))return res.status(401).json({error:'Admin login required'});
   const sql=db();
   if(req.method==='GET'&&p==='admin/products')return res.status(200).json({products:await sql`SELECT * FROM products ORDER BY created_at DESC`});
   if(req.method==='POST'&&p==='admin/products'){
    const b=req.body||{};if(!clean(b.name,120))return res.status(400).json({error:'Product name required'});
    const row=await sql`INSERT INTO products(name,description,category,image_url,price_bdt,price_usd,stock)
     VALUES(${clean(b.name,120)},${clean(b.description,1000)},${clean(b.category,80)},${clean(b.image_url,1000)},${Math.max(0,Number(b.price_bdt)||0)},${Math.max(0,Number(b.price_usd)||0)},${Math.max(0,Math.floor(Number(b.stock)||0))}) RETURNING *`;
    return res.status(201).json({product:row[0]});
   }
   if(req.method==='GET'&&p==='admin/orders')return res.status(200).json({orders:await sql`SELECT * FROM orders ORDER BY created_at DESC LIMIT 200`});
   if(req.method==='PATCH'&&p==='admin/orders'){
    const b=req.body||{},status=['pending','confirmed','shipped','delivered','cancelled'].includes(b.status)?b.status:'pending';
    const row=await sql`UPDATE orders SET status=${status} WHERE id=${clean(b.id,80)} RETURNING id,status`;return res.status(200).json({order:row[0]});
   }
  }
  return res.status(404).json({error:'Not found'});
 }catch(e){console.error(e);return res.status(500).json({error:'Server error. Check Vercel function logs and environment variables.'})}
}
