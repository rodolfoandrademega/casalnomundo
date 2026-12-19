const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),pages=fs.readdirSync(root).filter(file=>file.endsWith('.html'));
test('pages load scripts only from this site and contain no inline scripts or handlers',()=>{
  for(const page of pages){
    const html=fs.readFileSync(path.join(root,page),'utf8');
    for(const [,attrs,body] of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)){
      const src=/\ssrc="([^"]+)"/.exec(attrs)?.[1];
      assert(src,`${page}: inline <script> is blocked by the CSP`);
      assert(!/^(https?:)?\/\//i.test(src),`${page}: external script ${src}`);
      assert.equal(body.trim(),'',`${page}: script with src must be empty`);
    }
    assert(!/\son[a-z]+=["']/i.test(html),`${page}: inline event handler`);
    assert(!/fonts\.googleapis|unpkg\.com|cdn\.jsdelivr/.test(html),`${page}: third-party asset`);
  }
});
test('the production CSP forbids inline and third-party scripts and is mirrored by the local server',()=>{
  const config=JSON.parse(fs.readFileSync(path.join(root,'vercel.json'),'utf8'));
  const headers=Object.fromEntries(config.headers.find(rule=>rule.source==='/(.*)').headers.map(h=>[h.key,h.value]));
  const csp=headers['Content-Security-Policy'];
  assert.match(csp,/script-src 'self';/);assert.doesNotMatch(csp,/script-src[^;]*(unsafe-inline|unsafe-eval|https:)/);
  assert.match(csp,/frame-ancestors 'none'/);assert.match(csp,/object-src 'none'/);
  assert.equal(headers['Cross-Origin-Opener-Policy'],'same-origin');assert.match(headers['Strict-Transport-Security'],/max-age=\d{8}/);
  const server=fs.readFileSync(path.join(root,'server.py'),'utf8');assert(server.includes("script-src 'self'"));
});
test('vendored libraries exist with pinned versions',()=>{
  for(const file of ['vendor/supabase-js/supabase-2.120.1.js','vendor/leaflet/leaflet-1.9.4.js','vendor/leaflet/leaflet-1.9.4.css','vendor/leaflet/leaflet-heat-0.2.0.js','vendor/fonts/fonts.css'])assert(fs.statSync(path.join(root,file)).size>1000,file);
  const css=fs.readFileSync(path.join(root,'vendor/fonts/fonts.css'),'utf8');
  for(const [,file] of css.matchAll(/url\(\/(vendor\/fonts\/[^)]+)\)/g))assert(fs.existsSync(path.join(root,file)),file);
});
