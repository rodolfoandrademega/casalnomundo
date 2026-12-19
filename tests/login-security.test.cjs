const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('panel-app.js','utf8');
async function attempt(error,{throws=false}={}){
  const start=html.indexOf("document.getElementById('login-form').addEventListener('submit',async e=>{");
  const end=html.indexOf("document.getElementById('logout-button').onclick",start);
  assert(start>=0&&end>start);
  const nodes={'login-submit':{disabled:false},'login-submit-label':{},'login-error':{},'login-password':{value:'synthetic-secret'},'login-email':{value:'test@example.com'},'login-form':{setAttribute(){},removeAttribute(){},addEventListener(_type,callback){this.submit=callback;}}};
  let message='',loaded=0;
  const context={window:{CNM_SUPABASE_CLIENT:{auth:{async signInWithPassword(){if(throws)throw Error('network');return {error};}}}},document:{getElementById:id=>nodes[id]},showLogin:text=>message=text,load:async()=>loaded++};
  vm.runInNewContext(html.slice(start,end),context);
  await nodes['login-form'].submit({preventDefault(){},currentTarget:nodes['login-form']});
  return {message,loaded,nodes};
}
test('network and service failures do not falsely report an incorrect password',async()=>{
  for(const error of [{status:0},{status:503}]){
    const result=await attempt(error);assert.match(result.message,/serviço de acesso/);assert.equal(result.loaded,0);assert.equal(result.nodes['login-password'].value,'');
  }
});
test('invalid credentials, unconfirmed emails and rate limits have distinct instructions',async()=>{
  for(const [error,expected]of [[{status:400,code:'invalid_credentials'},/Esqueci minha senha/],[{status:400,code:'email_not_confirmed'},/Confirme seu e-mail/],[{status:429},/Muitas tentativas/]]){
    const result=await attempt(error);assert.match(result.message,expected);assert.equal(result.nodes['login-password'].value,'');assert.equal(result.nodes['login-submit'].disabled,false);
  }
});
test('login clears the password after success and unexpected connection errors',async()=>{
  const success=await attempt(null);assert.equal(success.loaded,1);assert.equal(success.nodes['login-password'].value,'');
  const failure=await attempt(null,{throws:true});assert.match(failure.message,/conectar/);assert.equal(failure.nodes['login-password'].value,'');
});
