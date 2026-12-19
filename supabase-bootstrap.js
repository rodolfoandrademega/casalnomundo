(() => {
  if(window.CNM_AUTH_RECOVERY_REDIRECT)return;
  // data-supabase="preview": public pages load the Supabase client only for an
  // authenticated preview (?preview=1). Visitors use /api/content and /api/track.
  const script=document.currentScript,mode=script?.dataset?.supabase||'always';
  const wanted=mode!=='preview'||new URLSearchParams(location.search).get('preview')==='1';
  const SDK='/vendor/supabase-js/supabase-2.120.1.js';
  const loadSdk=()=>window.supabase?Promise.resolve():new Promise((resolve,reject)=>{const tag=document.createElement('script');tag.src=SDK;tag.onload=()=>resolve();tag.onerror=()=>reject(new Error('sdk'));document.head.appendChild(tag);});
  window.CNM_SUPABASE_READY = wanted ? (async () => {
    try {
      const [response] = await Promise.all([fetch('/api/config', {cache:'no-store'}), loadSdk()]);
      if (!response.ok || !window.supabase) return null;
      const config = await response.json();
      if (!config.supabaseUrl || !config.supabasePublishableKey) return null;
      window.CNM_SUPABASE_CLIENT = window.supabase.createClient(config.supabaseUrl, config.supabasePublishableKey);
      return window.CNM_SUPABASE_CLIENT;
    } catch (_) {
      return null;
    }
  })() : Promise.resolve(null);
})();
