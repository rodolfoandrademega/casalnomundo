(() => {
  // Enter country code + area code + number; presentation formatting is preserved.
  function whatsapp(value) {
    const raw=typeof value==='string'?value.trim():'';
    if(!/^\+?[\d\s().-]+$/.test(raw))return '';
    const digits=raw.replace(/\D/g,'');
    return /^[1-9]\d{7,14}$/.test(digits)?'https://wa.me/'+digits:'';
  }
  const destination=item=>item?.linkType==='whatsapp'?whatsapp(item.phone):String(item?.url||'');
  function error(item,{required=false}={}) {
    if(item.phone&&!whatsapp(item.phone))return 'Informe um telefone válido com código do país e DDD. Ex.: +55 (83) 98209-1244.';
    if(item.linkType==='whatsapp'&&!whatsapp(item.phone))return 'Informe o número do WhatsApp com código do país e DDD.';
    if(required&&item.linkType!=='whatsapp'&&!String(item.url||'').trim())return 'Informe o link de destino.';
    return '';
  }
  function defaultBrazilPhone(value) {
    const raw=String(value||'').trim();
    if(!raw||raw.startsWith('+')||!/[0-9]/.test(raw))return raw;
    const digits=raw.replace(/\D/g,'');
    // A pasted full Brazilian number already includes its country code.
    return digits.startsWith('55')&&digits.length>=12?'+'+raw:'+55 '+raw;
  }
  function preparePhoneInput(input) {
    const before=input.value,after=defaultBrazilPhone(before);
    if(before===after)return;
    const start=input.selectionStart,end=input.selectionEnd,offset=after.length-before.length;
    input.value=after;
    if(start!==null&&end!==null)input.setSelectionRange(Math.max(0,start+offset),Math.max(0,end+offset));
  }
  // Hospedagens: Airbnb, reserva direta com o Casal (Instagram/WhatsApp) ou outro link.
  const DIRECT_HANDLE='casalhospeda';
  function instagramHandle(value){
    const raw=String(value||'').trim().replace(/^https?:\/\/(www\.)?(instagram\.com|ig\.me\/m)\//i,'').replace(/^@+/,'').replace(/[/?#].*$/,'');
    return /^[A-Za-z0-9._]{1,30}$/.test(raw)?raw.toLowerCase():'';
  }
  const hostOf=url=>{try{return new URL(String(url||'')).hostname.toLowerCase();}catch(_){return '';}};
  const isAirbnbUrl=url=>/(^|\.)airbnb\.[a-z.]+$|(^|\.)abnb\.me$/.test(hostOf(url));
  function stayType(item){
    if(item?.bookingType==='airbnb'||item?.bookingType==='direct'||item?.bookingType==='link')return item.bookingType;
    return item?.linkType!=='whatsapp'&&isAirbnbUrl(item?.url)?'airbnb':'link';
  }
  const stayHandle=item=>instagramHandle(item?.instagram)||DIRECT_HANDLE;
  function stayDestination(item){
    const type=stayType(item);
    if(type==='airbnb')return String(item?.url||'');
    if(type==='direct'){
      if(item?.directChannel==='whatsapp'){const wa=whatsapp(item.phone);return wa?wa+'?text='+encodeURIComponent('Olá! Vi na MegaBio e quero reservar: '+String(item.title||'a hospedagem').slice(0,120)):'';}
      return 'https://ig.me/m/'+stayHandle(item);
    }
    return destination(item);
  }
  // Every direct stay opens the same chat, so reports need one key per stay.
  function stayTrackingUrl(item,index=0){
    const url=stayDestination(item);
    return stayType(item)==='direct'&&url?url.split('?')[0]+'#stay-'+String(item?._id||index):url;
  }
  function stayLabels(item){
    const type=stayType(item);
    if(type==='airbnb')return {type,badge:'Airbnb',cta:'Ver no Airbnb'};
    if(type==='direct')return {type,badge:'Reserva com a gente',cta:item?.directChannel==='whatsapp'?'Reservar pelo WhatsApp':'Reservar com @'+stayHandle(item)};
    return {type,badge:'',cta:''};
  }
  function stayError(item){
    const type=stayType(item);
    if(type==='airbnb'){
      if(!String(item.url||'').trim())return 'Cole o link do anúncio no Airbnb.';
      if(!isAirbnbUrl(item.url))return 'Use o link do anúncio no Airbnb (por exemplo, https://www.airbnb.com.br/rooms/...).';
      return '';
    }
    if(type==='direct'){
      if(item.directChannel==='whatsapp')return whatsapp(item.phone)?'':'Informe o WhatsApp das reservas com código do país e DDD.';
      return !String(item.instagram||'').trim()||instagramHandle(item.instagram)?'':'Informe o @ do Instagram das reservas, por exemplo @casalhospeda.';
    }
    return error(item,{required:true});
  }
  const api={whatsapp,destination,error,defaultBrazilPhone,preparePhoneInput,instagramHandle,isAirbnbUrl,stayType,stayDestination,stayTrackingUrl,stayLabels,stayError,DIRECT_HANDLE};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else window.CNM_CONTACT=api;
})();
