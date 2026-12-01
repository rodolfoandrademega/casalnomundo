(() => {
  const node=id=>document.getElementById(id),requestForm=node('recovery-request'),passwordForm=node('recovery-password');
  const fragment=new URLSearchParams(location.hash.slice(1)),query=new URLSearchParams(location.search);
  const accessToken=fragment.get('access_token'),refreshToken=fragment.get('refresh_token'),tokenHash=query.get('token_hash');
  const hasRecovery=(fragment.get('type')==='recovery'&&!!accessToken&&!!refreshToken)||(query.get('type')==='recovery'&&!!tokenHash);
  const invalidLink=fragment.has('error')||query.has('error')||fragment.has('error_code')||query.has('error_code');
  // Recovery credentials are used only in memory, never left in the address or browser storage.
  if(location.hash||tokenHash||query.has('error'))history.replaceState(null,'',location.pathname);
  let client=null,ready=false,busy=false,finished=false,cooldown=0;
  function message(text,error=false){node('recovery-message').textContent=text;node('recovery-message').dataset.error=String(error);}
  function showRequest(text=''){
    ready=false;requestForm.hidden=false;passwordForm.hidden=true;passwordForm.reset();
    node('recovery-title').textContent='Recupere seu acesso.';
    node('recovery-intro').textContent='Informe o e-mail cadastrado para receber um link e escolher uma nova senha.';
    message(text,!!text);
  }
  function sessionExpired(){showRequest('Este link é inválido ou expirou. Solicite um novo link de recuperação.');}
  async function boot(){
    try{
      const response=await fetch('/api/config',{cache:'no-store'});if(!response.ok)throw new Error('config');
      const config=await response.json();if(!config.supabaseUrl||!config.supabasePublishableKey||!window.supabase)throw new Error('config');
      client=window.supabase.createClient(config.supabaseUrl,config.supabasePublishableKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,flowType:'implicit'}});
      if(hasRecovery){
        const result=tokenHash?await client.auth.verifyOtp({token_hash:tokenHash,type:'recovery'}):await client.auth.setSession({access_token:accessToken,refresh_token:refreshToken});
        if(result.error||!result.data?.session){sessionExpired();return;}
        const verified=await client.auth.getUser();if(verified.error||!verified.data?.user){sessionExpired();return;}
        ready=true;requestForm.hidden=true;passwordForm.hidden=false;
        node('recovery-title').textContent='Escolha sua nova senha.';
        node('recovery-intro').textContent='Seu link foi validado. Defina uma senha para voltar a acessar o painel.';
        message('');node('new-password').focus();
      }else showRequest(invalidLink?'Este link é inválido ou expirou. Solicite um novo link de recuperação.':'');
    }catch(_){node('recovery-title').textContent='Não foi possível conectar.';node('recovery-intro').textContent='Atualize esta página e tente novamente.';message('A recuperação de acesso está indisponível no momento.',true);}
    finally{node('recovery-card').setAttribute('aria-busy','false');}
  }
  requestForm.addEventListener('submit',async event=>{
    event.preventDefault();if(!client||busy||Date.now()<cooldown||!requestForm.reportValidity())return;
    busy=true;const button=node('request-submit');button.disabled=true;button.textContent='Solicitando link…';message('');
    try{
      const {error}=await client.auth.resetPasswordForEmail(node('recovery-email').value.trim(),{redirectTo:location.origin+'/redefinir-senha'});
      if(error){if(error.status===429)message('Aguarde alguns minutos antes de solicitar outro link.',true);else message('Não foi possível enviar a solicitação. Tente novamente mais tarde.',true);return;}
      cooldown=Date.now()+60000;button.textContent='Solicitação enviada';
      message('Se houver uma conta com esse e-mail, você receberá as instruções. Confira a caixa de entrada e a pasta de spam. Aguarde um minuto antes de solicitar outro link.');
    }catch(_){message('Não foi possível conectar. Confira sua conexão e tente novamente.',true);}
    finally{busy=false;button.disabled=false;button.textContent=Date.now()<cooldown?'Solicitação enviada':'Enviar link de recuperação';}
  });
  passwordForm.addEventListener('submit',async event=>{
    event.preventDefault();if(!client||!ready||busy||finished)return;
    const password=node('new-password'),confirmation=node('confirm-password');
    confirmation.setCustomValidity(password.value===confirmation.value?'':'As senhas precisam ser iguais.');
    if(!passwordForm.reportValidity())return;
    if(password.value.length<12||password.value.length>128){message('Use uma senha entre 12 e 128 caracteres.',true);return;}
    busy=true;const button=node('password-submit');button.disabled=true;button.textContent='Salvando…';message('');
    try{
      const {error}=await client.auth.updateUser({password:password.value});
      if(error){
        if([401,403].includes(error.status)||['session_not_found','refresh_token_not_found','refresh_token_already_used'].includes(error.code)){sessionExpired();return;}
        message(error.code==='same_password'?'Escolha uma senha diferente da anterior.':error.code==='weak_password'?'Escolha uma senha mais forte e exclusiva.':'Não foi possível atualizar a senha. Tente novamente ou solicite outro link.',true);return;
      }
      finished=true;ready=false;passwordForm.reset();passwordForm.hidden=true;requestForm.hidden=true;
      node('recovery-title').textContent='Senha atualizada.';node('recovery-intro').textContent='Agora você pode entrar no painel com sua nova senha.';
      node('recovery-login').textContent='Entrar no painel';message('Sua senha foi alterada. Suas permissões de acesso foram preservadas.');
      // Revoke refresh tokens on other devices after recovering a lost account.
      const logout=await client.auth.signOut({scope:'global'}).catch(()=>({error:true}));
      if(logout?.error)message('Senha atualizada. Não foi possível confirmar o encerramento das outras sessões. Confira suas sessões no Supabase.',true);
      node('recovery-login').focus();
    }catch(_){message('A conexão foi interrompida. Se a atualização tiver sido concluída, entre com a nova senha; caso contrário, solicite outro link.',true);}
    finally{busy=false;button.disabled=false;button.textContent='Salvar nova senha';}
  });
  node('confirm-password').addEventListener('input',()=>node('confirm-password').setCustomValidity(''));
  node('new-password').addEventListener('input',()=>node('confirm-password').setCustomValidity(''));
  node('show-password').addEventListener('change',event=>{for(const id of ['new-password','confirm-password'])node(id).type=event.target.checked?'text':'password';});
  window.addEventListener('pagehide',()=>passwordForm.reset());
  boot();
})();
