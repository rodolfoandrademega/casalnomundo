const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const sql=fs.readFileSync(path.join(__dirname,'../supabase/security-hardening.sql'),'utf8');
test('internal SECURITY DEFINER helpers are closed to visitors and logged-in users',()=>{
 for(const fn of ['megabio_capture_items(jsonb,jsonb,text,text,text)','megabio_normalize_items(jsonb)','megabio_normalize_content(jsonb)','megabio_prepare_content()','megabio_audit_content()','megabio_audit_members()'])
  assert.match(sql,new RegExp('revoke execute on function public\\.'+fn.replace(/[()[\]]/g,'\\$&')+' from public, anon, authenticated;'),fn);
});
test('panel-only functions are closed to the anonymous role, public reads stay open',()=>{
 for(const fn of ['save_site_sections','list_site_members','update_site_member','trash_site_item','restore_site_item','record_site_access','save_premium_media'])assert.match(sql,new RegExp('revoke execute on function public\\.'+fn+'\\([^)]*\\) from anon;'),fn);
 for(const fn of ['list_premium_media','is_site_admin','has_site_permission'])assert.doesNotMatch(sql,new RegExp('function public\\.'+fn+'\\('),fn+' must stay callable');
 assert.doesNotMatch(sql,/\b(drop|delete|truncate|update)\b\s+(table|from|public)/i,'permissions only, no content changes');
});
