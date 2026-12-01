const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const enabled=!!process.env.JSDOM_MODULE;
async function fixture({fragment='',query='',sessionError=false,userError=false,updateError=null,requestError=null,logoutError=null,offline=false}={}){
 const {JSDOM}=require(process.env.JSDOM_MODULE),dom=new JSDOM(fs.readFileSync(path.join(__dirname,'../redefinir-senha.html'),'utf8'),{runScripts:'outside-only',url:'https://www.casalnomundo.com.br/redefinir-senha'+query+fragment}),w=dom.window;
 const calls=[];const auth={setSession:async args=>{calls.push(['session',args]);return sessionError?{error:{code:'invalid_token'}}:{data:{session:{user:{id:'account'}}}};},verifyOtp:async args=>{calls.push(['otp',args]);return {data:{session:{user:{id:'account'}}}};},getUser:async()=>userError?{error:{code:'invalid_token'}}:{data:{user:{id:'account'}}},updateUser:async args=>{calls.push(['update',args]);return {error:updateError};},signOut:async args=>{calls.push(['signout',args]);return {error:logoutError};},resetPasswordForEmail:async(email,options)=>{calls.push(['recover',{email,options}]);return {error:requestError};}};
 w.supabase={createClient(url,key,options){calls.push(['client',options]);return {auth};}};
 w.fetch=async()=>({ok:!offline,json:async()=>({supabaseUrl:'https://test.supabase.co',supabasePublishableKey:'test-public-key'})});
 w.eval(fs.readFileSync(path.join(__dirname,'../password-recovery.js'),'utf8'));await new Promise(setImmediate);
 const node=id=>w.document.getElementById(id);return {dom,w,calls,node,submit(id){node(id).dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));},async settle(){await new Promise(setImmediate);}};
}
const fragment='#type=recovery&access_token=test-access&refresh_token=test-refresh';
test('request screen does not accept an existing browser session as password reset authorization',{skip:!enabled},async()=>{
 const f=await fixture();try{assert.equal(f.node('recovery-request').hidden,false);assert.equal(f.node('recovery-password').hidden,true);assert(!f.calls.some(([name])=>name==='session'));f.node('new-password').value='A-synthetic-password';f.node('confirm-password').value='A-synthetic-password';f.submit('recovery-password');await f.settle();assert(!f.calls.some(([name])=>name==='update'));}finally{f.dom.window.close();}
});
test('valid recovery is checked with the auth server and isolated from persisted admin sessions',{skip:!enabled},async()=>{
 const f=await fixture({fragment});try{assert.equal(f.node('recovery-password').hidden,false);assert.equal(f.w.location.hash,'');assert.equal(f.w.localStorage.length,0);const options=f.calls.find(([name])=>name==='client')[1];assert.equal(options.auth.persistSession,false);assert.equal(options.auth.autoRefreshToken,false);assert.equal(options.auth.detectSessionInUrl,false);assert.deepEqual(JSON.parse(JSON.stringify(f.calls.find(([name])=>name==='session')[1])),{access_token:'test-access',refresh_token:'test-refresh'});}finally{f.dom.window.close();}
});
test('expired and unverified links cannot expose the password form',{skip:!enabled},async()=>{
 for(const options of [{fragment,sessionError:true},{fragment,userError:true},{fragment:'#error=access_denied&error_code=otp_expired'},{fragment:'#type=recovery'}]){const f=await fixture(options);try{assert.equal(f.node('recovery-password').hidden,true);assert.equal(f.node('recovery-request').hidden,false);assert(!f.calls.some(([name])=>name==='update'));}finally{f.dom.window.close();}}
});
test('custom email token hashes are verified as recovery tokens and removed from the address',{skip:!enabled},async()=>{
 const f=await fixture({query:'?type=recovery&token_hash=synthetic-token'});try{assert.equal(f.w.location.search,'');assert.equal(f.node('recovery-password').hidden,false);assert.deepEqual(JSON.parse(JSON.stringify(f.calls.find(([name])=>name==='otp')[1])),{token_hash:'synthetic-token',type:'recovery'});}finally{f.dom.window.close();}
});
test('matching passwords update only the password and clear the temporary recovery session',{skip:!enabled},async()=>{
 const f=await fixture({fragment});try{f.node('new-password').value='A-synthetic-password';f.node('confirm-password').value='A-synthetic-password';f.submit('recovery-password');await f.settle();assert.deepEqual(JSON.parse(JSON.stringify(f.calls.find(([name])=>name==='update')[1])),{password:'A-synthetic-password'});assert.equal(f.node('new-password').value,'');assert(f.node('recovery-password').hidden);assert.equal(f.node('recovery-title').textContent,'Senha atualizada.');assert.deepEqual(JSON.parse(JSON.stringify(f.calls.find(([name])=>name==='signout')[1])),{scope:'global'});f.submit('recovery-password');assert.equal(f.calls.filter(([name])=>name==='update').length,1);}finally{f.dom.window.close();}
});
test('short, long and mismatched passwords do not call updateUser',{skip:!enabled},async()=>{
 for(const [value,confirm]of [['short','short'],['a'.repeat(129),'a'.repeat(129)],['A-synthetic-password','Different-password']]){const f=await fixture({fragment});try{f.node('new-password').value=value;f.node('confirm-password').value=confirm;f.submit('recovery-password');await f.settle();assert(!f.calls.some(([name])=>name==='update'));}finally{f.dom.window.close();}}
});
test('provider failures preserve retry and session expiration clears password fields',{skip:!enabled},async()=>{
 for(const updateError of [{code:'same_password'},{status:401,code:'session_not_found'}]){const f=await fixture({fragment,updateError});try{f.node('new-password').value='A-synthetic-password';f.node('confirm-password').value='A-synthetic-password';f.submit('recovery-password');await f.settle();assert.equal(f.node('password-submit').disabled,false);assert.equal(f.node('recovery-message').dataset.error,'true');if(updateError.status===401){assert.equal(f.node('new-password').value,'');assert(f.node('recovery-password').hidden);}}finally{f.dom.window.close();}}
});
test('reset email uses the entered address and own recovery page; repeats are throttled',{skip:!enabled},async()=>{
 const f=await fixture();try{f.node('recovery-email').value='test@example.com';f.submit('recovery-request');await f.settle();const request=f.calls.find(([name])=>name==='recover')[1];assert.equal(request.email,'test@example.com');assert.equal(request.options.redirectTo,'https://www.casalnomundo.com.br/redefinir-senha');assert.match(f.node('recovery-message').textContent,/Se houver uma conta/);f.submit('recovery-request');assert.equal(f.calls.filter(([name])=>name==='recover').length,1);}finally{f.dom.window.close();}
});
test('email rate limits and offline configuration fail clearly without exposing credentials',{skip:!enabled},async()=>{
 const f=await fixture({requestError:{status:429}});try{f.node('recovery-email').value='test@example.com';f.submit('recovery-request');await f.settle();assert.match(f.node('recovery-message').textContent,/Aguarde/);assert.equal(f.node('request-submit').disabled,false);}finally{f.dom.window.close();}
 const offline=await fixture({offline:true});try{assert.match(offline.node('recovery-title').textContent,/Não foi possível conectar/);assert(offline.node('recovery-password').hidden);}finally{offline.dom.window.close();}
});
test('recovery routing preserves the token only for the own recovery page and ordinary visits stay unchanged',()=>{
 const script=fs.readFileSync(path.join(__dirname,'../auth-recovery-router.js'),'utf8');
 for(const hash of ['', '#identity',fragment,'#error_code=otp_expired']){let target=null;const context={URLSearchParams,window:{},location:{hash,search:'',replace:url=>{target=url;}}};vm.runInNewContext(script,context);if(hash===fragment||hash.includes('error_code')){assert.equal(target,'/redefinir-senha'+hash);assert.equal(context.window.CNM_AUTH_RECOVERY_REDIRECT,true);}else assert.equal(target,null);}
});
test('shared bootstrap never consumes recovery credentials while redirecting',async()=>{
 let fetches=0;const context={window:{CNM_AUTH_RECOVERY_REDIRECT:true},fetch:async()=>{fetches++;throw Error('must not fetch');}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../supabase-bootstrap.js'),'utf8'),context);assert.equal(fetches,0);assert.equal(context.window.CNM_SUPABASE_READY,undefined);
});

test('failed global signout reports the limitation without repeating the password change',{skip:!enabled},async()=>{
 const f=await fixture({fragment,logoutError:{status:503}});try{f.node('new-password').value='A-synthetic-password';f.node('confirm-password').value='A-synthetic-password';f.submit('recovery-password');await f.settle();assert.equal(f.node('recovery-title').textContent,'Senha atualizada.');assert.match(f.node('recovery-message').textContent,/outras sessões/);assert.equal(f.node('new-password').value,'');assert(f.node('recovery-password').hidden);}finally{f.dom.window.close();}
});
