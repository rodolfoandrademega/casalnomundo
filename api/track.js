const {createHmac}=require('node:crypto');
const validateEvent=require('../lib/event-input');
const createLimiter=require('../lib/rate-limit');
const allow=createLimiter({limit:60,windowMs:60_000});
const clientAddress=req=>String(req.headers['x-real-ip']||req.headers['x-forwarded-for']||req.socket?.remoteAddress||'').split(',')[0].trim();
const sameOrigin=req=>{const origin=req.headers.origin;if(!origin)return true;try{return new URL(origin).host===req.headers.host;}catch(_){return false;}};
async function readBody(req){
  if(req.body!==undefined)return typeof req.body==='string'?req.body:Buffer.isBuffer(req.body)?req.body.toString('utf8'):JSON.stringify(req.body);
  let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>1024)break;}return raw;
}
module.exports=async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'Método não permitido.'});}
  if(!sameOrigin(req))return res.status(403).json({error:'Origem não permitida.'});
  let event;
  try{const raw=await readBody(req);if(Buffer.byteLength(raw)>1024)return res.status(413).json({error:'Evento muito grande.'});event=validateEvent(JSON.parse(raw));}catch(_){event=null;}
  if(!event)return res.status(400).json({error:'Evento inválido.'});
  const url=(process.env.SUPABASE_URL||'').replace(/\/$/,''),publicKey=process.env.SUPABASE_PUBLISHABLE_KEY;
  const secret=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!publicKey)return res.status(503).json({error:'Relatórios indisponíveis.'});
  // Only a keyed hash of the address is used, and only to count requests per minute.
  const client=createHmac('sha256',secret||publicKey).update(clientAddress(req)).digest('hex').slice(0,32);
  if(!allow(client))return res.status(429).json({error:'Muitos eventos. Tente mais tarde.'});
  const request=(path,headers,body)=>fetch(url+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body),signal:AbortSignal.timeout(8000)});
  try{
    if(secret){
      const headers={apikey:secret,...(secret.startsWith('eyJ')?{Authorization:'Bearer '+secret}:{})};
      const recorded=await request('/rest/v1/rpc/record_site_event',headers,{p_kind:event.kind,p_link_id:event.link_id,p_label:event.label,p_lat:event.lat,p_lon:event.lon,p_client:client});
      if(recorded.ok)return (await recorded.json())===true?res.status(204).end():res.status(429).json({error:'Muitos eventos. Tente mais tarde.'});
      // Before supabase/tracking.sql is applied the function does not exist yet.
      if(recorded.status!==404)throw new Error('unavailable');
      const inserted=await request('/rest/v1/site_events',{...headers,Prefer:'return=minimal'},event);
      if(!inserted.ok)throw new Error('unavailable');
      return res.status(204).end();
    }
    const inserted=await request('/rest/v1/site_events',{apikey:publicKey,Prefer:'return=minimal'},event);
    if(!inserted.ok)throw new Error('unavailable');
    return res.status(204).end();
  }catch(_){return res.status(503).json({error:'Relatórios indisponíveis.'});}
};
