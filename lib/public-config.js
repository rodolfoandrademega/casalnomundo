// Fail closed if a server credential is placed in the browser's environment field.
module.exports=function publicConfig(env=process.env){
  const key=env.SUPABASE_PUBLISHABLE_KEY || '';
  let allowed=/^sb_publishable_[A-Za-z0-9_-]+$/.test(key);
  if(key.startsWith('eyJ')){
    try{allowed=JSON.parse(Buffer.from(key.split('.')[1],'base64url').toString()).role==='anon';}catch(_){allowed=false;}
  }
  return {supabaseUrl:allowed?(env.SUPABASE_URL || ''):'',supabasePublishableKey:allowed?key:''};
};
