/* Esconde a tela de carregamento quando o app.js marca o conteúdo como pronto.
   Na primeira visita da sessão espera a animação do logo terminar (~2,5 s). */
(function(){
  const loader=document.getElementById('megabio-loader');if(!loader)return;
  let seen=false;try{seen=sessionStorage.getItem('cnm-intro-seen')==='1';sessionStorage.setItem('cnm-intro-seen','1');}catch(_){}
  const reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(seen)loader.classList.add('is-quick');
  const minimum=(seen||reduce)?0:2500;
  let finished=false;
  function finish(){
    if(finished)return;finished=true;
    const wait=Math.max(0,minimum-performance.now());
    setTimeout(()=>{loader.classList.add('is-done');setTimeout(()=>{loader.hidden=true;},500);},wait);
  }
  function check(){if(document.body.classList.contains('content-ready')){observer.disconnect();finish();}}
  const observer=new MutationObserver(check);
  observer.observe(document.body,{attributes:true,attributeFilter:['class']});
  check();
})();
