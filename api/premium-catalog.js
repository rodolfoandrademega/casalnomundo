// Public catalog of the author's collection: watermarked previews only, never originals.
const PREVIEW=/^previews\/[0-9a-f-]{36}\.jpg$/i,PREVIEW_VIDEO=/^previews\/[0-9a-f-]{36}\.(webm|mp4)$/i;
module.exports=async function handler(req,res){
 if(req.method!=='GET'&&req.method!=='HEAD'){res.setHeader('Allow','GET, HEAD');res.setHeader('Cache-Control','no-store');return res.status(405).json({error:'Método não permitido.'});}
 const url=(process.env.SUPABASE_URL||'').replace(/\/$/,''),key=process.env.SUPABASE_PUBLISHABLE_KEY;
 const fail=()=>{res.setHeader('Cache-Control','no-store');return res.status(503).json({error:'Acervo em preparação.',items:[]});};
 if(!url||!key)return fail();
 try{
  const response=await fetch(url+'/rest/v1/rpc/list_premium_media',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw new Error('unavailable');
  // ?canal=megabio lists the MegaBio showcase; anything else lists the Site's. Older databases without flags: Site only.
  const channel=new URL(req.url||'/','https://x').searchParams.get('canal')==='megabio'?'megabio':'site';
  const shown=row=>channel==='megabio'?row.show_megabio===true:(row.show_site===undefined?true:row.show_site===true);
  const rows=await response.json(),publicUrl=path=>url+'/storage/v1/object/public/premium-previews/'+path;
  const items=(Array.isArray(rows)?rows:[]).filter(shown).map(row=>({id:row.id,code:'ACV-'+String(row.id||'').replace(/-/g,'').slice(0,6).toUpperCase(),title:row.title,description:row.description,location:row.location,media_type:row.media_type==='video'?'video':'photo',price_cents:row.price_cents,license:row.license,resolution:row.resolution,previewUrl:PREVIEW.test(row.preview_path||'')?publicUrl(row.preview_path):'',previewVideoUrl:PREVIEW_VIDEO.test(row.preview_video_path||'')?publicUrl(row.preview_video_path):''}));
  res.setHeader('Cache-Control','public, max-age=0, s-maxage=30, stale-while-revalidate=300');
  return res.status(200).json({items,channel,ordering:'contact'});
 }catch(_){return fail();}
};
