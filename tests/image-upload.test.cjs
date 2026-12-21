const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
function setup(hostname='example.com',fetch=()=>{throw new Error('unexpected fetch')},overrides={}) {
  const document={createElement:()=>({getContext:()=>({fillRect(){},drawImage(){}}),toBlob(callback){callback(new Blob([Buffer.from('89504e470d0a1a0a00000000','hex')],{type:'image/png'}))}})};
  const context={window:{},Uint8Array,File,Blob,document,createImageBitmap:async()=>({width:4000,height:3000,close(){}}),crypto:webcrypto,location:{hostname},fetch,...overrides};
  vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../image-upload.js'),'utf8'),context);
  return context.window.CNM_IMAGES;
}
const png=()=>new File([Buffer.from('89504e470d0a1a0a00000000','hex')],'private-name.png',{type:'image/png'});
test('validates format, size and signature before any upload',async()=>{
  const images=setup();
  await images.validate(png());
  await assert.rejects(images.validate(new File(['<svg/>'],'x.svg',{type:'image/svg+xml'})),/JPG/);
  await assert.rejects(images.validate(new File(['not a png'],'x.png',{type:'image/png'})),/formato/);
  await assert.rejects(images.validate(new File([],'empty.png',{type:'image/png'})),/vazia/);
  await assert.rejects(images.validate({size:15*1024*1024+1,type:'image/png'}),/15 MB/);
  await assert.rejects(images.validate({size:40*1024*1024+1,type:'image/png'},{input:true}),/40 MB/);
  await assert.rejects(images.validate({size:15*1024*1024+1,type:'image/gif'},{input:true}),/GIF.*15 MB/);
});
test('section formats fill photos without distortion and keep the entire product inside its frame',()=>{
 const images=setup();
 for(const section of ['profile','stay','destinations','highlights','products']){
  const format=images.FORMATS[section],box=images.placement(4000,2000,format);
  assert.equal(box.width/box.height,2);
  if(section==='products'){assert(box.width<=format.width&&box.height<=format.height);assert.equal(box.y,(format.height-box.height)/2);}
  else{assert(box.width>=format.width&&box.height>=format.height);assert(box.x<=0&&box.y<=0);}
 }
});
test('upload sends the resized file with the correct section and closes decoded resources',async()=>{
 let frame,draw,closed=false,uploaded;
 const images=setup('example.com',undefined,{
  createImageBitmap:async()=>({width:4000,height:2000,close(){closed=true}}),
  document:{createElement:()=>frame={getContext:()=>({fillRect(){},drawImage(...args){draw=args}}),toBlob(callback){callback(new Blob([Buffer.from('89504e470d0a1a0a00000000','hex')],{type:'image/png'}))}}}
 });
 const original=png(),client={storage:{from:()=>({upload:async(key,file)=>{uploaded={key,file};return {}},getPublicUrl:()=>({data:{publicUrl:'https://example.com/image.png'}})})}};
 await images.upload(original,{client,admin:true,section:'products'});
 assert.equal(frame.width,1600);assert.equal(frame.height,1600);assert.equal(draw[2],400);assert.equal(draw[3],1600);assert.equal(draw[4],800);
 assert.notEqual(uploaded.file,original);assert.match(uploaded.key,/images\/products\//);assert(closed);
});
test('failed image decoding prevents upload while GIFs remain animated originals',async()=>{
 let uploads=0;const images=setup('example.com',undefined,{createImageBitmap:async()=>{throw new Error('decode')}});
 const client={storage:{from:()=>({upload:async()=>{uploads++;return {}},getPublicUrl:()=>({data:{publicUrl:'https://example.com/a.gif'}})})}};
 await assert.rejects(images.upload(png(),{client,admin:true,section:'profile'}),/ajustar/);assert.equal(uploads,0);
 const gif=new File(['GIF89a...'],'animation.gif',{type:'image/gif'});
 assert.equal(await images.prepare(gif,'profile'),gif);
 await images.upload(gif,{client,admin:true,section:'profile'});assert.equal(uploads,1);
});
test('uploads as an admin with a new immutable key and returns a public URL',async()=>{
  const images=setup(),calls=[];
  const client={storage:{from(bucket){assert.equal(bucket,'site-images');return {
    async upload(key,file,options){calls.push({key,file,options});return {error:null}},
    getPublicUrl:key=>({data:{publicUrl:'https://example.supabase.co/storage/v1/object/public/site-images/'+key}})
  }}}};
  const first=await images.upload(png(),{client,admin:true});
  const second=await images.upload(png(),{client,admin:true});
  assert.notEqual(first,second);assert.equal(calls[0].options.upsert,false);
  assert.match(calls[0].key,/^images\/[a-f0-9-]+\.png$/);assert(!first.includes('private-name'));
});
test('requires an admin and never falls back to local storage on production',async()=>{
  const images=setup();
  await assert.rejects(images.upload(png(),{client:{},admin:false,local:true}),/administrador/);
  await assert.rejects(images.upload(png(),{client:null,admin:false,local:true}),/administrador/);
});
test('reports storage errors without returning an unsaved URL',async()=>{
  const images=setup();
  const client={storage:{from:()=>({upload:async()=>({error:{message:'Bucket not found',statusCode:404}})})}};
  await assert.rejects(images.upload(png(),{client,admin:true}),/ainda não foi ativado/);
});
test('local fallback sends the file body and propagates server failures',async()=>{
  const images=setup('localhost',async(url,options)=>{
    assert.equal(url,'/api/uploads');assert.equal(options.method,'POST');assert.equal(options.headers['Content-Type'],'image/png');
    return {ok:true,json:async()=>({url:'/uploads/test.png'})};
  });
  assert.equal(await images.upload(png(),{local:true}),'/uploads/test.png');
  const unavailable=setup('localhost',async()=>({ok:false}));
  await assert.rejects(unavailable.upload(png(),{local:true}),/servidor local/);
});
test('previews only supported URLs, never script or inline HTML',()=>{
  const images=setup();
  assert.equal(images.previewUrl('javascript:alert(1)'),'');
  assert.equal(images.previewUrl('data:text/html,anything'),'');
  assert.equal(images.previewUrl('/uploads/test.png'),'/uploads/test.png');
  assert.equal(images.previewUrl('casal-no-mundo.webp'),'casal-no-mundo.webp');
});
const mp4=()=>new File([Buffer.from('000000186674797069736f6d0000020069736f6d6d703432','hex')],'capa.mp4',{type:'video/mp4'});
test('video accepts MP4/WebM only when explicitly allowed for the profile and enforces 25 MB',async()=>{
 const images=setup();await images.validate(mp4(),{allowVideo:true});
 await assert.rejects(images.validate(mp4()),/JPG/);
 await assert.rejects(images.validate({size:26*1024*1024,type:'video/mp4'},{allowVideo:true}),/25 MB/);
 await assert.rejects(images.validate(new File(['not a movie'],'fake.mp4',{type:'video/mp4'}),{allowVideo:true}),/vídeo/);
 await assert.rejects(images.upload(mp4(),{allowVideo:true,section:'products',admin:true,client:{}}),/apenas para a capa/);
});
test('video goes directly to storage using a signed profile upload, without exposing a server key',async()=>{
 const images=setup('example.com',async(url,options)=>{assert.equal(url,'/api/video-upload');assert.equal(options.headers.Authorization,'Bearer user-jwt');assert.equal(JSON.parse(options.body).mimeType,'video/mp4');return {ok:true,json:async()=>({bucket:'site-videos',path:'videos/profile/test.mp4',token:'signed'})};});
 let uploaded=false;
 const client={
  auth:{getSession:async()=>({data:{session:{access_token:'user-jwt'}}})},
  storage:{from(bucket){
   assert.equal(bucket,'site-videos');
   return {
    async uploadToSignedUrl(path,token,file){assert.equal(path,'videos/profile/test.mp4');assert.equal(token,'signed');assert.equal(file.type,'video/mp4');uploaded=true;return {error:null}},
    getPublicUrl:()=>({data:{publicUrl:'https://test.supabase.co/storage/v1/object/public/site-videos/videos/profile/test.mp4'}})
   };
  }}
 };
 const url=await images.upload(mp4(),{client,admin:true,allowVideo:true,section:'profile'});assert(uploaded);assert.match(url,/site-videos/);
});

test('website images use their own permission folder while preserving the image format',async()=>{
 let uploaded,frame;
 const images=setup('example.com',undefined,{document:{createElement:()=>frame={getContext:()=>({fillRect(){},drawImage(){}}),toBlob(callback){callback(new Blob([Buffer.from('89504e470d0a1a0a00000000','hex')],{type:'image/png'}))}}}});
 const client={storage:{from:()=>({upload:async(key)=>{uploaded=key;return {}},getPublicUrl:()=>({data:{publicUrl:'https://example.com/site.png'}})})}};
 await images.upload(png(),{client,admin:true,section:'stay',storageSection:'website'});
 assert.match(uploaded,/^images\/website\//);assert.equal(frame.width,1600);assert.equal(frame.height,1600);
});

test('large photos are reduced in halves to a sharp, high-resolution frame and reported to the panel',async()=>{
 const canvases=[];let info;
 const images=setup('example.com',undefined,{
  createImageBitmap:async()=>({width:8000,height:6000,close(){}}),
  document:{createElement:()=>{const c={draws:[],getContext:()=>({fillRect(){},drawImage(...args){c.draws.push(args)}}),toBlob(callback,type,quality){c.requested=(c.requested||[]).concat([[type,quality]]);callback(new Blob([Buffer.from('89504e470d0a1a0a00000000','hex')],{type:'image/png'}))}};canvases.push(c);return c;}}
 });
 const client={storage:{from:()=>({upload:async()=>({}),getPublicUrl:()=>({data:{publicUrl:'https://example.com/p.png'}})})}};
 await images.upload(png(),{client,admin:true,section:'profile',onPrepared:value=>info=value});
 const output=canvases.at(-1);
 assert.equal(output.width,2400);assert.equal(output.height,1600);
 assert(canvases.length>=2,'downscaled in steps');for(const step of canvases.slice(0,-1))assert(step.width>=2400*1.05/1.0001||step.width>=2400);
 assert.deepEqual(output.requested[0],['image/webp',.92],'WebP at high quality first');
 assert.equal(info.sourceWidth,8000);assert.equal(info.width,2400);assert.equal(info.upscaleAvoided,false);assert.equal(info.cropped,true,'4:3 photo cropped to 3:2');
 assert.match(images.describe(info),/8000 × 6000 px otimizada para 2400 × 1600 px/);
});
test('small photos are never enlarged and the panel suggests a better size',()=>{
 const images=setup();
 const small=images.plan(900,600,images.FORMATS.profile);
 assert.equal(small.width,900);assert.equal(small.height,600);assert.equal(small.upscaleAvoided,true);
 const product=images.plan(800,400,images.FORMATS.products);
 assert.equal(product.width,800);assert.equal(product.height,800);assert.equal(product.box.y,200);
 const message=images.describe({sourceWidth:900,sourceHeight:600,width:900,height:600,bytes:120000,originalBytes:300000,type:'image/webp',ideal:{width:2400,height:1600},upscaleAvoided:true,cropped:false,format:'Horizontal · 3:2'});
 assert.match(message,/menor que o ideal \(2400 × 1600 px\)/);assert.match(message,/sem ampliar/);assert.match(message,/WebP/);
 assert.match(images.describe({sourceWidth:3000,sourceHeight:3000,width:2400,height:1600,bytes:900000,originalBytes:6000000,type:'image/webp',ideal:{width:2400,height:1600},upscaleAvoided:false,cropped:true,format:'Horizontal · 3:2'}),/recortada no formato horizontal/);
});
test('site images keep their proportions without crop, padding or enlargement',()=>{
 const images=setup();
 assert.equal(images.formatFor('website').fit,'inside');
 let target=images.plan(6000,2000,images.formatFor('website'));assert.equal(target.width,2400);assert.equal(target.height,800);
 target=images.plan(1200,1800,images.formatFor(undefined));assert.equal(target.width,1200);assert.equal(target.height,1800);
});
test('iPhone HEIC photos are accepted as originals even when the browser omits their type, and converted on upload',async()=>{
 const images=setup();
 const heic=new File([Buffer.from('0000001c6674797068656963000000006d696631','hex')],'IMG_0001.HEIC',{type:''});
 await images.validate(heic,{input:true});
 await assert.rejects(images.validate(heic),/JPG/,'only converted images are stored');
 await assert.rejects(images.validate(new File(['not heic'],'x.heic',{type:'image/heic'}),{input:true}),/formato/);
 const failing=setup('example.com',undefined,{createImageBitmap:async()=>{throw new Error('decode')},URL:{createObjectURL:()=>'blob:x',revokeObjectURL(){}},Image:class{set src(_){setTimeout(()=>this.onerror())}}});
 await assert.rejects(failing.prepare(heic,'stay'),/HEIC/);
});
test('photos with transparency keep it when the browser cannot encode WebP',async()=>{
 const types=[];
 const images=setup('example.com',undefined,{document:{createElement:()=>({getContext:()=>({fillRect(){},drawImage(){},getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})}),toBlob(callback,type){types.push(type);callback(new Blob([Buffer.from('89504e470d0a1a0a00000000','hex')],{type:'image/png'}))}})}});
 const result=await images.prepare(png(),'highlights');
 assert.equal(result.type,'image/png');assert.deepEqual(types.slice(0,2),['image/webp','image/png'],'never JPEG for transparent images');
});
test('browsers that reject the orientation option (Firefox, older Safari) fall back to a regular image decode',async()=>{
 let fallback=false;
 const images=setup('example.com',undefined,{
  createImageBitmap:async(file,options)=>{if(options)throw new TypeError('imageOrientation not supported');return {width:3000,height:2000,close(){}};},
  URL:{createObjectURL:()=>'blob:photo',revokeObjectURL(){}},
  Image:class{constructor(){this.naturalWidth=3000;this.naturalHeight=2000;}set src(_){fallback=true;setTimeout(()=>this.onload());}}
 });
 const result=await images.prepare(png(),'stay');
 assert(fallback,'decoded with an <img> element');assert.equal(result.cnmInfo.width,1600);assert.equal(result.cnmInfo.sourceWidth,3000);
});
