(() => {
  const hash=new URLSearchParams(location.hash.slice(1)),query=new URLSearchParams(location.search);
  const recovery=hash.get('type')==='recovery'||query.get('type')==='recovery';
  const expired=hash.has('error_code')||query.has('error_code');
  if(recovery||expired){window.CNM_AUTH_RECOVERY_REDIRECT=true;location.replace('/redefinir-senha'+location.search+location.hash);}
})();
