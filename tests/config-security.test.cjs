const {test}=require('node:test');
const assert=require('node:assert/strict');
const publicConfig=require('../lib/public-config');
const token=role=>'eyJhbGciOiJIUzI1NiJ9.'+Buffer.from(JSON.stringify({role})).toString('base64url')+'.synthetic';
test('browser config rejects server secrets and privileged JWTs, including accidental misconfiguration',()=>{
  for(const key of ['sb_secret_SYNTHETIC',token('service_role'),token('authenticated'),'eyJ.malformed.token','']){
    const result=publicConfig({SUPABASE_URL:'https://test.supabase.co',SUPABASE_PUBLISHABLE_KEY:key,SUPABASE_SECRET_KEY:'sb_secret_SYNTHETIC'});
    assert.deepEqual(result,{supabaseUrl:'',supabasePublishableKey:''});
  }
  for(const key of ['sb_publishable_SYNTHETIC',token('anon')]){
    assert.equal(publicConfig({SUPABASE_PUBLISHABLE_KEY:key}).supabasePublishableKey,key);
  }
});
