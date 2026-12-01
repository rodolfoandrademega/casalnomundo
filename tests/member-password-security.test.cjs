const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const enabled=!!process.env.JSDOM_MODULE;
test('user creation clears the password field after success and provider failures',{skip:!enabled},async()=>{
  const {JSDOM}=require(process.env.JSDOM_MODULE);
  for(const ok of [true,false]){
    const dom=new JSDOM('<section id="users"></section>',{url:'https://example.com/admin',runScripts:'outside-only'}),w=dom.window;
    try{
      w.eval(fs.readFileSync('permissions.js','utf8'));w.eval(fs.readFileSync('user-management.js','utf8'));
      w.fetch=async()=>({ok,json:async()=>ok?{user_id:'synthetic-id'}:{error:'Não foi possível criar a conta.'}});
      await w.CNM_USERS.mount({client:{auth:{getSession:async()=>({data:{session:{access_token:'synthetic-token'}}})}},native:false,canCreate:true,permissions:['users','profile'],container:w.document.getElementById('users')});
      const form=w.document.getElementById('create-member-form');
      form.elements.name.value='Test';form.elements.email.value='test@example.com';form.elements.password.value='synthetic-secret';form.querySelector('[value="profile"]').checked=true;
      form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await new Promise(setImmediate);
      assert.equal(form.elements.password.value,'');assert.equal(form.querySelector('[type="submit"]').disabled,false);
      if(!ok)assert.equal(form.querySelector('.member-message').dataset.error,'true');
    }finally{w.close();}
  }
});
