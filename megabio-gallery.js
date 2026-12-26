// MegaBio: "Acervo autoral" section with its own showcase (separate from the Site's), protected previews only.
(() => {
  const LIMIT=6;
  const ready=()=>new Promise(resolve=>{
    if(document.body.classList.contains('content-ready'))return resolve();
    const observer=new MutationObserver(()=>{if(document.body.classList.contains('content-ready')){observer.disconnect();resolve();}});
    observer.observe(document.body,{attributes:true,attributeFilter:['class']});
  });
  async function start(){
    const container=document.getElementById('megabio-gallery');if(!container||!window.CNM_ACERVO)return;
    const [items]=await Promise.all([window.CNM_ACERVO.load('megabio'),ready()]);
    const data=window.CasalPage?.current?.()||{},site=data.website||{};
    const contactUrl=(data.contact?.active!==false&&data.contact?.url)||site.contactUrl||'';
    const more=document.getElementById('megabio-gallery-more');
    if(items.length)window.CNM_ACERVO.mount(container,items,{contactUrl,limit:LIMIT});else container.innerHTML='';
    if(more){more.hidden=items.length<=LIMIT;more.onclick=()=>{window.CNM_ACERVO.mount(container,items,{contactUrl});more.hidden=true;container.querySelectorAll('.acv-tile')[LIMIT]?.focus();};}
    window.CasalPage?.syncSections?.();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
