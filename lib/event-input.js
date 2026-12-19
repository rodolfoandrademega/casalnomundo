// Validates one anonymous analytics event before it reaches the database.
const KINDS=new Set(['visit','click','section','location']);
const CONTROL=/[\u0000-\u001f\u007f]/;
const clean=(value,max)=>{const text=typeof value==='string'?value.trim():'';return text.length<=max&&!CONTROL.test(text)?text:null;};
module.exports=function validateEvent(body){
  if(!body||typeof body!=='object'||Array.isArray(body))return null;
  const kind=body.type??body.kind;
  if(!KINDS.has(kind))return null;
  if(kind==='location'){
    const lat=Number(body.lat),lon=Number(body.lon);
    if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<-90||lat>90||lon<-180||lon>180)return null;
    // About 10 km of precision: never store an exact position.
    return {kind,link_id:'',label:'',lat:Math.round(lat*10)/10,lon:Math.round(lon*10)/10};
  }
  const id=clean(body.id??body.link_id,80),label=clean(body.label??'',120);
  if(!id||label===null)return null;
  return {kind,link_id:id,label,lat:null,lon:null};
};
