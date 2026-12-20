(() => {
  // Originals can be large (phone and camera photos): they are resized in the browser,
  // and only the optimized result is uploaded.
  const MAX_INPUT_BYTES = 40 * 1024 * 1024;
  // Size of the stored file. Optimized photos stay far below this; it mostly matters for GIFs,
  // which are uploaded unchanged to keep their animation (see supabase/image-quality.sql).
  const MAX_BYTES = 15 * 1024 * 1024;
  const MAX_GIF_BYTES = MAX_BYTES;
  const TARGET_BYTES = 4.5 * 1024 * 1024;
  const MAX_PIXELS = 60000000;
  const TYPES = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'};
  const INPUT_TYPES = {...TYPES,'image/heic':'heic','image/heif':'heif','image/avif':'avif'};
  const MAX_VIDEO_BYTES=25*1024*1024;
  const VIDEO_TYPES={'video/mp4':'mp4','video/webm':'webm'};
  // Chrome on macOS often reports HEIC photos without a MIME type.
  const typeOf=file=>file?.type||(/\.(heic|heif)$/i.test(file?.name||'')?'image/heic':'');
  const mb=bytes=>Math.round(bytes/1024/1024);
  // Sizes are about twice the largest display size, so photos stay sharp on Retina/AMOLED screens.
  const FORMATS={
    profile:{width:2400,height:1600,fit:'cover',positionY:.39,label:'Horizontal · 3:2'},
    stay:{width:1600,height:1600,fit:'cover',label:'Quadrada · 1:1'},
    destinations:{width:1800,height:1200,fit:'cover',label:'Horizontal · 3:2'},
    highlights:{width:1440,height:1440,fit:'cover',label:'Quadrada · 1:1'},
    products:{width:1600,height:1600,fit:'contain',label:'Quadrada · 1:1'}
  };
  // Site images keep their own proportions: no cropping and no white bars.
  const FREE_FORMAT={width:2400,height:2400,fit:'inside',label:'Proporção livre · até 2400 px no lado maior'};
  const formatFor=section=>FORMATS[section]||FREE_FORMAT;
  function placement(width,height,format){
    if(format.fit==='inside'){const scale=Math.min(1,format.width/width,format.height/height);return {x:0,y:0,width:width*scale,height:height*scale};}
    const scale=(format.fit==='contain'?Math.min:Math.max)(format.width/width,format.height/height);
    const drawWidth=width*scale,drawHeight=height*scale;
    return {x:(format.width-drawWidth)/2,y:(format.height-drawHeight)*(format.positionY??.5),width:drawWidth,height:drawHeight};
  }
  // Output frame for one source. A small photo is never enlarged: the frame shrinks to the
  // photo's real resolution instead, so no blur is added.
  function plan(width,height,format){
    if(format.fit==='inside'){const box=placement(width,height,format),w=Math.max(1,Math.round(box.width)),h=Math.max(1,Math.round(box.height));return {width:w,height:h,box:{x:0,y:0,width:w,height:h},upscaleAvoided:false};}
    const scale=(format.fit==='contain'?Math.min:Math.max)(format.width/width,format.height/height);
    const shrink=scale>1?1/scale:1;
    const target={...format,width:Math.max(1,Math.round(format.width*shrink)),height:Math.max(1,Math.round(format.height*shrink))};
    return {width:target.width,height:target.height,box:placement(width,height,target),upscaleAvoided:scale>1};
  }
  // Downscaling in halves keeps fine detail (hair, leaves, text) instead of the
  // jagged, grainy result of a single large reduction.
  function stepDown(source,width,height,targetWidth){
    let current=source,w=width,h=height;
    while(w/2>=targetWidth*1.05&&w>2){
      const nw=Math.max(1,Math.round(w/2)),nh=Math.max(1,Math.round(h/2)),step=document.createElement('canvas');step.width=nw;step.height=nh;
      const ctx=step.getContext('2d');if(!ctx)break;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(current,0,0,nw,nh);
      current=step;w=nw;h=nh;
    }
    return current;
  }
  function hasTransparency(context,width,height){
    if(typeof context.getImageData!=='function')return false;
    try{const data=context.getImageData(0,0,width,height).data;for(let i=3;i<data.length;i+=16)if(data[i]<255)return true;}catch(_){}
    return false;
  }
  async function encode(canvas,transparent){
    const blobOf=(type,quality)=>new Promise(resolve=>canvas.toBlob(resolve,type,quality));
    // WebP gives the best quality per byte and keeps transparency.
    for(const quality of [.92,.86,.8]){const blob=await blobOf('image/webp',quality);if(blob?.type==='image/webp'&&blob.size<=TARGET_BYTES)return blob;if(blob?.type!=='image/webp')break;}
    // Browsers without WebP encoding (older Safari): PNG when there is transparency, otherwise high-quality JPEG.
    if(transparent){const blob=await blobOf('image/png');if(blob?.size&&blob.size<=MAX_BYTES)return blob;}
    let fallback=null;
    for(const quality of [.93,.88,.82]){const blob=await blobOf('image/jpeg',quality);if(!blob?.size)continue;fallback=blob;if(blob.size<=TARGET_BYTES)return blob;}
    return fallback;
  }
  async function decode(file){
    if(typeof createImageBitmap==='function'){try{return {source:await createImageBitmap(file,{imageOrientation:'from-image'})};}catch(_){}}
    const objectUrl=URL.createObjectURL(file);
    try{const source=await new Promise((resolve,reject)=>{const img=new Image();img.decoding='async';img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('decode'));img.src=objectUrl;});return {source,objectUrl};}
    catch(error){URL.revokeObjectURL(objectUrl);throw error;}
  }
  async function prepare(file,section){
    // Preserve animated GIFs and videos. Their display is fitted by the site CSS.
    if(file.type==='image/gif'||Object.hasOwn(VIDEO_TYPES,file.type))return file;
    const format=formatFor(section);
    let decoded=null;
    try{
      decoded=await decode(file);
      const source=decoded.source,width=source.naturalWidth||source.width,height=source.naturalHeight||source.height;
      if(!width||!height||width*height>MAX_PIXELS)throw new Error('dimensions');
      const target=plan(width,height,format);
      const scaled=stepDown(source,width,height,target.box.width);
      const canvas=document.createElement('canvas');canvas.width=target.width;canvas.height=target.height;
      const context=canvas.getContext('2d');if(!context)throw new Error('canvas');
      // White padding keeps the full product visible, including JPEGs without transparency.
      if(format.fit==='contain'){context.fillStyle='#ffffff';context.fillRect(0,0,canvas.width,canvas.height);}
      context.imageSmoothingEnabled=true;context.imageSmoothingQuality='high';
      context.drawImage(scaled,target.box.x,target.box.y,target.box.width,target.box.height);
      const transparent=format.fit!=='contain'&&['image/png','image/webp','image/avif','image/gif'].includes(file.type)&&hasTransparency(context,canvas.width,canvas.height);
      const blob=await encode(canvas,transparent);
      if(!blob||!blob.size||blob.size>MAX_BYTES||!Object.hasOwn(TYPES,blob.type))throw new Error('encode');
      const result=new File([blob],'imagem.'+TYPES[blob.type],{type:blob.type});await validate(result);
      const ideal=format.fit==='inside'?null:{width:format.width,height:format.height};
      const cropped=format.fit==='cover'&&Math.abs(width/height-format.width/format.height)/(format.width/format.height)>.04;
      result.cnmInfo={sourceWidth:width,sourceHeight:height,width:canvas.width,height:canvas.height,bytes:blob.size,originalBytes:file.size,type:blob.type,ideal,upscaleAvoided:target.upscaleAvoided,cropped,format:format.label};
      return result;
    }catch(_){throw new Error(/hei[cf]/i.test(typeOf(file))?'Este navegador não abriu a foto HEIC. Envie pelo Safari ou exporte a foto como JPG.':'Não foi possível ajustar esta imagem. Escolha outra imagem JPG, PNG, WebP ou HEIC com até 60 megapixels.');}
    finally{decoded?.source?.close?.();if(decoded?.objectUrl)URL.revokeObjectURL(decoded.objectUrl);}
  }
  const kb=bytes=>bytes>=1024*1024?(bytes/1024/1024).toFixed(1).replace('.',',')+' MB':Math.max(1,Math.round(bytes/1024))+' KB';
  const formatName=type=>({'image/webp':'WebP','image/jpeg':'JPG','image/png':'PNG'}[type]||'imagem');
  // A short, plain-language report of what happened to the photo, with a size suggestion when it helps.
  function describe(info){
    if(!info)return '';
    const parts=[`Foto de ${info.sourceWidth} × ${info.sourceHeight} px otimizada para ${info.width} × ${info.height} px (${formatName(info.type)}, ${kb(info.bytes)}${info.originalBytes>info.bytes?`, antes ${kb(info.originalBytes)}`:''}).`];
    if(info.upscaleAvoided&&info.ideal)parts.push(`Ela é menor que o ideal (${info.ideal.width} × ${info.ideal.height} px), então foi mantida no tamanho real, sem ampliar. Se tiver uma versão maior, ela fica mais nítida em telas grandes.`);
    if(info.cropped)parts.push(`Foi recortada no formato ${info.format.toLowerCase()}: confira o enquadramento na prévia.`);
    return parts.join(' ');
  }
  async function validate(file,{allowVideo=false,input=false}={}) {
    if (!file || !file.size) throw new Error('Escolha uma imagem que não esteja vazia.');
    const video=allowVideo&&Object.hasOwn(VIDEO_TYPES,file.type);
    if(video){
      if(file.size>MAX_VIDEO_BYTES)throw new Error('O vídeo deve ter no máximo 25 MB.');
      const bytes=new Uint8Array(await file.slice(0,4096).arrayBuffer()),text=String.fromCharCode(...bytes);
      const valid=file.type==='video/mp4'?text.slice(4,8)==='ftyp'&&['isom','iso2','iso3','iso4','iso5','iso6','avc1','mp41','mp42','M4V ','dash','cmfc','MSNV'].some(brand=>text.slice(8).includes(brand)):[26,69,223,163].every((byte,index)=>bytes[index]===byte)&&text.includes('webm');
      if(!valid)throw new Error('O arquivo não corresponde a um vídeo MP4 ou WebM válido.');
      return;
    }
    const types=input?INPUT_TYPES:TYPES,type=typeOf(file);
    if (!Object.hasOwn(types,type)) throw new Error(input?'Escolha uma imagem JPG, PNG, WebP, HEIC ou GIF.':'Escolha uma imagem JPG, PNG, WebP ou GIF.');
    if (type==='image/gif'&&file.size>MAX_GIF_BYTES) throw new Error(`O GIF deve ter no máximo ${mb(MAX_GIF_BYTES)} MB. GIFs são enviados sem alteração para manter a animação.`);
    const limit=input?MAX_INPUT_BYTES:MAX_BYTES;
    if (file.size > limit) throw new Error(`A imagem deve ter no máximo ${mb(limit)} MB.`);
    const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const text = (start, end) => String.fromCharCode(...bytes.slice(start, end));
    const iso = text(4,8)==='ftyp';
    const matches = {
      'image/jpeg': bytes[0]===255 && bytes[1]===216 && bytes[2]===255,
      'image/png': [137,80,78,71,13,10,26,10].every((byte, index)=>bytes[index]===byte),
      'image/webp': text(0,4)==='RIFF' && text(8,12)==='WEBP',
      'image/gif': ['GIF87a','GIF89a'].includes(text(0,6)),
      'image/heic': iso, 'image/heif': iso, 'image/avif': iso
    };
    if (!matches[type]) throw new Error('O arquivo não corresponde ao formato da imagem. Escolha outro arquivo.');
  }
  function previewUrl(value) {
    const url=String(value || '').trim();
    return /^(https?:\/\/|\.?\.?\/)/i.test(url) || /^[\w-]+\.(jpe?g|png|webp|gif|mp4|webm)$/i.test(url) ? url : '';
  }
  async function upload(file, {client, admin, local=false, section=null,storageSection=section,allowVideo=false,onPrepared=null}) {
    const video=allowVideo&&Object.hasOwn(VIDEO_TYPES,file?.type);
    await validate(file,{allowVideo,input:!video});
    if(video&&section!=='profile')throw new Error('Vídeos podem ser enviados apenas para a capa do perfil.');
    const ready=async()=>{const prepared=await prepare(file,section);if(typeof onPrepared==='function'&&prepared.cnmInfo)onPrepared(prepared.cnmInfo);return prepared;};
    if (client && admin) {
      if(video){
        const {data:{session}}=await client.auth.getSession();if(!session)throw new Error('Entre novamente para enviar o vídeo.');
        const response=await fetch('/api/video-upload',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({mimeType:file.type,size:file.size})});
        const signed=await response.json().catch(()=>({}));
        if(!response.ok){if(response.status===404&&['localhost','127.0.0.1','[::1]'].includes(location.hostname))throw new Error('Abra o painel publicado da MegaBio para enviar o vídeo.');throw new Error(signed.error||'Não foi possível preparar o envio do vídeo.');}
        const bucket=client.storage.from(signed.bucket);
        const {error}=await bucket.uploadToSignedUrl(signed.path,signed.token,file,{contentType:file.type,cacheControl:'31536000'});
        if(error)throw new Error('Não foi possível enviar o vídeo. Verifique a conexão e tente novamente.');
        return bucket.getPublicUrl(signed.path).data.publicUrl;
      }
      file=await ready();
      const folder=['profile','stay','destinations','products','highlights','website'].includes(storageSection)?storageSection+'/':'';
      const key=`images/${folder}${crypto.randomUUID()}.${TYPES[file.type]}`;
      const bucket=client.storage.from('site-images');
      const {error}=await bucket.upload(key,file,{contentType:file.type,cacheControl:'31536000',upsert:false});
      if (error) {
        if (/bucket.*not found/i.test(error.message || '')) throw new Error('O envio de imagens ainda não foi ativado. Entre em contato com o administrador.');
        if (['401','403'].includes(String(error.statusCode))) throw new Error('Não foi possível enviar. Confira seu acesso de administrador e tente novamente.');
        if (String(error.statusCode)==='413' || /size|too large|exceed/i.test(error.message || '')) throw new Error(file.type==='image/gif'?'Este GIF passa do limite atual do armazenamento. Use um GIF menor ou peça para aplicar o ajuste de limite do Supabase.':'A imagem passa do limite do armazenamento. Tente outra foto.');
        throw new Error('Não foi possível enviar a imagem. Verifique sua conexão e tente novamente.');
      }
      const {data}=bucket.getPublicUrl(key);
      if (!data?.publicUrl) throw new Error('Não foi possível obter o endereço da imagem. Tente novamente.');
      return data.publicUrl;
    }
    if (local && !client && ['localhost','127.0.0.1','[::1]'].includes(location.hostname)) {
      if(!video)file=await ready();
      const response=await fetch(video?'/api/media':'/api/uploads',{method:'POST',headers:{'Content-Type':file.type},body:file});
      if (!response.ok) throw new Error('Não foi possível enviar. Confira se o servidor local está atualizado.');
      return (await response.json()).url;
    }
    throw new Error('Entre com uma conta de administrador para enviar imagens.');
  }
  const ACCEPT='image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,.heic,.heif';
  window.CNM_IMAGES={validate,upload,prepare,placement,plan,describe,formatFor,FORMATS,FREE_FORMAT,previewUrl,ACCEPT,MAX_BYTES,MAX_INPUT_BYTES,MAX_GIF_BYTES,MAX_VIDEO_BYTES};
})();
