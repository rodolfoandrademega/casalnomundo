// MegaBio: "Acervo autoral" section with a few protected previews and a link to the full collection.
(() => {
  const LIMIT=6;
  const ready=()=>new Promise(resolve=>{
    if(document.body.classList.contains('content-ready'))return resolve();
    const observer=new MutationObserver(()=>{if(document.body.classList.contains('content-ready')){observer.disconnect();resolve();}});
    observer.observe(document.body,{attributes:true,attributeFilter:['class']});
  });
  async function start(){
    const container=document.getElementById('megabio-gallery');if(!container||!window.CNM_ACERVO)return;
    const [items]=await Promise.all([window.CNM_ACERVO.load(),ready()]);
    const data=window.CasalPage?.current?.()||{},site=data.website||{};
    const contactUrl=(data.contact?.active!==false&&data.contact?.url)||site.contactUrl||'';
    const more=document.getElementById('megabio-gallery-more');
    if(more){more.href=site.portalEnabled?'/site?pagina=acervo':'/site#ws-gallery';more.hidden=site.enabled!==true;}
    if(items.length)window.CNM_ACERVO.mount(container,items,{contactUrl,limit:LIMIT});else container.innerHTML='';
    window.CasalPage?.syncSections?.();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
