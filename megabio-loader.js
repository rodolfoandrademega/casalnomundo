/* Tela de carregamento da MegaBio.
   1. Espera as partes do logo carregarem e só então começa a animação (.is-playing).
   2. A página só abre quando a animação terminou inteira E o app.js marcou o conteúdo como pronto.
   Quem prefere menos movimento vê o logo parado, sem espera extra. */
(function(){
  const loader=document.getElementById('megabio-loader');if(!loader)return;
  const reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const HOLD=450; // pausa curta com o logo completo antes de abrir a página
  let animationDone=reduce,contentReady=false,closing=false;

  function close(){
    if(closing||!animationDone||!contentReady)return;closing=true;
    setTimeout(()=>{loader.classList.add('is-done');setTimeout(()=>{loader.hidden=true;},500);},reduce?0:HOLD);
  }
  function endAnimation(){if(!animationDone){animationDone=true;close();}}

  // A última etapa da animação é o "no mundo" sendo escrito.
  loader.addEventListener('animationend',event=>{if(event.animationName==='cnm-write')endAnimation();});

  function start(){
    if(loader.classList.contains('is-playing'))return;
    loader.classList.add('is-playing');
    if(!reduce)setTimeout(endAnimation,4000); // garantia caso o navegador não avise o fim da animação
  }
  const images=[...loader.querySelectorAll('img')];
  Promise.all(images.map(img=>img.decode?img.decode().catch(()=>{}):Promise.resolve())).then(start);
  setTimeout(start,3000); // conexão muito lenta: começa mesmo sem todas as partes

  function check(){if(document.body.classList.contains('content-ready')){observer.disconnect();contentReady=true;close();}}
  const observer=new MutationObserver(check);
  observer.observe(document.body,{attributes:true,attributeFilter:['class']});
  check();
})();
