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
  const api={whatsapp,destination,error,defaultBrazilPhone,preparePhoneInput};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else window.CNM_CONTACT=api;
})();
