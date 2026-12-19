// Public content served from the Vercel CDN: one fast request for visitors
// instead of loading the Supabase SDK. Saved changes appear within ~15 seconds.
module.exports=async function handler(req,res){
  if(req.method!=='GET'&&req.method!=='HEAD'){res.setHeader('Allow','GET, HEAD');return res.status(405).json({error:'Método não permitido.'});}
  const url=(process.env.SUPABASE_URL||'').replace(/\/$/,''),key=process.env.SUPABASE_PUBLISHABLE_KEY;
  const fail=()=>{res.setHeader('Cache-Control','no-store');return res.status(503).json({error:'Conteúdo indisponível.'});};
  if(!url||!key)return fail();
  try{
    const response=await fetch(url+'/rest/v1/site_content?id=eq.1&select=payload',{headers:{apikey:key,Accept:'application/json'},signal:AbortSignal.timeout(6000)});
    if(!response.ok)return fail();
    const rows=await response.json(),payload=Array.isArray(rows)&&rows[0]?.payload;
    if(!payload||typeof payload!=='object')return fail();
    res.setHeader('Cache-Control','public, max-age=0, s-maxage=15, stale-while-revalidate=300');
    res.setHeader('Content-Type','application/json; charset=utf-8');
    return res.status(200).json(payload);
  }catch(_){return fail();}
};
