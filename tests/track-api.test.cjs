const {test}=require('node:test'),assert=require('node:assert/strict');
const validateEvent=require('../lib/event-input'),createLimiter=require('../lib/rate-limit');
function response(){return {statusCode:200,headers:{},body:undefined,setHeader(k,v){this.headers[k.toLowerCase()]=v;},status(code){this.statusCode=code;return this;},json(body){this.body=body;return this;},end(){return this;}};}
function load(file,env,fetchImpl){
  const saved={...process.env},savedFetch=global.fetch;
  Object.assign(process.env,{SUPABASE_URL:'',SUPABASE_PUBLISHABLE_KEY:'',SUPABASE_SECRET_KEY:'',SUPABASE_SERVICE_ROLE_KEY:''},env);
  delete require.cache[require.resolve(file)];const handler=require(file);global.fetch=fetchImpl;
  return {handler,restore(){process.env=saved;global.fetch=savedFetch;}};
}
const req=(body,headers={})=>({method:'POST',headers:{host:'example.com','x-real-ip':'203.0.113.9',...headers},body});
test('event validation keeps only bounded, known event shapes and rounds locations',()=>{
  assert.deepEqual(validateEvent({type:'click',id:'promo_stay_1',label:'Pousada'}),{kind:'click',link_id:'promo_stay_1',label:'Pousada',lat:null,lon:null});
  assert.deepEqual(validateEvent({type:'location',lat:-7.11934,lon:-34.84521}),{kind:'location',link_id:'',label:'',lat:-7.1,lon:-34.8});
  for(const bad of [null,[],'x',{type:'hack',id:'a'},{type:'click'},{type:'click',id:'x'.repeat(81)},{type:'click',id:'a',label:'y'.repeat(121)},{type:'click',id:'a\u0000'},{type:'location',lat:91,lon:0},{type:'location',lat:'a',lon:1}])assert.equal(validateEvent(bad),null);
});
test('the per-instance limiter blocks bursts and resets after the window',()=>{
  const allow=createLimiter({limit:3,windowMs:1000});
  assert.deepEqual([1,2,3,4].map(()=>allow('a',0)),[true,true,true,false]);
  assert.equal(allow('b',0),true);assert.equal(allow('a',1000),true);
});
test('/api/track records through the rate-limited database function with the server key',async()=>{
  const calls=[];const {handler,restore}=load('../api/track.js',{SUPABASE_URL:'https://p.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_x',SUPABASE_SECRET_KEY:'sb_secret_y'},async(url,options)=>{calls.push({url,options});return {ok:true,status:200,json:async()=>true};});
  try{
    const res=response();await handler(req({type:'click',id:'promo_1',label:'Oferta'}),res);
    assert.equal(res.statusCode,204);assert.equal(calls.length,1);assert.match(calls[0].url,/\/rpc\/record_site_event$/);
    const body=JSON.parse(calls[0].options.body);assert.equal(body.p_kind,'click');assert.equal(body.p_link_id,'promo_1');assert.match(body.p_client,/^[a-f0-9]{32}$/);
    assert(!calls[0].options.body.includes('203.0.113.9'),'the visitor address is never sent');
    assert.equal(calls[0].options.headers.apikey,'sb_secret_y');
  }finally{restore();}
});
test('/api/track falls back to a direct insert before tracking.sql exists, and reports the shared limit',async()=>{
  let mode='missing';const calls=[];const {handler,restore}=load('../api/track.js',{SUPABASE_URL:'https://p.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_x',SUPABASE_SECRET_KEY:'sb_secret_y'},async url=>{calls.push(url);if(url.endsWith('/rpc/record_site_event'))return mode==='missing'?{ok:false,status:404}:{ok:true,status:200,json:async()=>false};return {ok:true,status:201};});
  try{
    let res=response();await handler(req({type:'visit',id:'page',label:'Página'}),res);assert.equal(res.statusCode,204);assert.match(calls.at(-1),/\/rest\/v1\/site_events$/);
    mode='limited';res=response();await handler(req({type:'visit',id:'page',label:'Página'},{'x-real-ip':'198.51.100.1'}),res);assert.equal(res.statusCode,429);
  }finally{restore();}
});
test('/api/track rejects other methods, foreign origins, bad payloads and bursts',async()=>{
  const {handler,restore}=load('../api/track.js',{SUPABASE_URL:'https://p.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_x'},async()=>({ok:true,status:201}));
  try{
    let res=response();await handler({method:'GET',headers:{}},res);assert.equal(res.statusCode,405);
    res=response();await handler(req({type:'visit',id:'page'},{origin:'https://evil.example'}),res);assert.equal(res.statusCode,403);
    res=response();await handler(req({type:'drop table',id:'x'}),res);assert.equal(res.statusCode,400);
    res=response();await handler(req('{"type":"click","id":"'+'x'.repeat(2000)+'"}'),res);assert.equal(res.statusCode,413);
    const statuses=[];for(let i=0;i<65;i++){res=response();await handler(req({type:'visit',id:'page'},{'x-real-ip':'192.0.2.77'}),res);statuses.push(res.statusCode);}
    assert.equal(statuses.filter(code=>code===204).length,60);assert.equal(statuses.at(-1),429);
  }finally{restore();}
});
test('/api/content serves the saved payload with a short CDN cache and never caches failures',async()=>{
  let ok=true;const {handler,restore}=load('../api/content.js',{SUPABASE_URL:'https://p.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_x'},async(url,options)=>{assert.match(url,/site_content\?id=eq\.1&select=payload$/);assert.equal(options.headers.apikey,'sb_publishable_x');return ok?{ok:true,json:async()=>[{payload:{profile:{name:'Casal'}}}]}:{ok:false};});
  try{
    let res=response();await handler({method:'GET',headers:{}},res);assert.equal(res.statusCode,200);assert.deepEqual(res.body,{profile:{name:'Casal'}});assert.match(res.headers['cache-control'],/s-maxage=15/);
    ok=false;res=response();await handler({method:'GET',headers:{}},res);assert.equal(res.statusCode,503);assert.equal(res.headers['cache-control'],'no-store');
    res=response();await handler({method:'POST',headers:{}},res);assert.equal(res.statusCode,405);
  }finally{restore();}
});
