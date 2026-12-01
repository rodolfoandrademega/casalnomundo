const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
test('PostgreSQL enforces section permissions, native-only management and revocation',{skip:!process.env.PGLITE_MODULE},async()=>{
 const {PGlite}=require(process.env.PGLITE_MODULE);
 const db=new PGlite();
 try{
  await db.exec(`
   create role anon; create role authenticated; create role service_role bypassrls;
   create schema auth; create schema storage;
   create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}',created_at timestamptz default now());
   create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
   grant usage on schema auth to authenticated,anon;
   create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
   create table storage.objects(id bigint generated always as identity primary key,bucket_id text,name text);
   alter table storage.objects enable row level security;
   create function storage.foldername(text) returns text[] language sql immutable as $$ select (string_to_array($1,'/'))[1:array_length(string_to_array($1,'/'),1)-1] $$;
   grant usage on schema storage to authenticated;
   grant insert on storage.objects to authenticated;
   grant usage on sequence storage.objects_id_seq to authenticated;
  `);
  for(let pass=0;pass<2;pass++)for(const file of ['schema.sql','storage.sql','access.sql','access-users.sql'])await db.exec(fs.readFileSync(path.join(__dirname,'../supabase',file),'utf8'));
  const native='00000000-0000-0000-0000-000000000001',editor='00000000-0000-0000-0000-000000000002',viewer='00000000-0000-0000-0000-000000000003';
  for(const [id,email] of [[native,'native@example.com'],[editor,'editor@example.com'],[viewer,'viewer@example.com']])await db.query('insert into auth.users(id,email) values($1,$2)',[id,email]);
  await db.query('insert into public.site_admins(user_id) values($1)',[native]);
  await db.exec(`insert into public.site_content(id,payload) values(1,'{"profile":{"name":"Original"},"stays":[{"title":"Keep"}]}');insert into public.site_events(kind) values('visit');`);
  const user=async id=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec('set role authenticated');};
  await user(native);
  assert.equal((await db.query('select * from public.list_site_members()')).rows.length,3);
  await db.query('select public.update_site_member($1,$2,$3)',[editor,['profile','users'],true]);
  await db.query('select public.update_site_member($1,$2,$3)',[viewer,['reports'],true]);
  await assert.rejects(db.query('select public.update_site_member($1,$2,$3)',[native,[],false]),/Native access/);
  await user(editor);
  assert.equal((await db.query("select public.has_site_permission('users') as allowed")).rows[0].allowed,true);
  assert.equal((await db.query('select * from public.site_members')).rows.length,1);
  assert.equal((await db.query('select * from public.site_events')).rows.length,0);
  assert.equal((await db.query(`update public.site_content set payload='{}' where id=1 returning id`)).rows.length,0);
  await assert.rejects(db.query('select public.list_site_members()'),/Access denied/);
  await assert.rejects(db.query('select public.update_site_member($1,$2,$3)',[editor,['reports'],true]),/Access denied/);
  await assert.rejects(db.query("update public.site_members set permissions=array['reports'] where user_id=$1",[editor]),/permission denied/);
  let revision=(await db.query('select updated_at::text as revision from public.site_content')).rows[0].revision;
  for(const patch of [{stays:[]},{permissions:['users']},{contact:{url:'changed'}},{website:{enabled:true,name:'Blocked'}}])await assert.rejects(db.query('select public.save_site_sections($1,$2)',[patch,revision]),/Section access denied/);
  const saved=await db.query('select public.save_site_sections($1,$2) as result',[{profile:{name:'Allowed'}},revision]);
  assert.equal(saved.rows[0].result.payload.profile.name,'Allowed');assert.equal(saved.rows[0].result.payload.stays[0].title,'Keep');
  await assert.rejects(db.query('select public.save_site_sections($1,$2)',[{profile:{name:'Stale'}},revision]),/Content changed/);
  await db.query('insert into storage.objects(bucket_id,name) values($1,$2)',['site-images','images/profile/new.png']);
  for(const filename of ['images/stay/blocked.png','images/missing-section.png'])await assert.rejects(db.query('insert into storage.objects(bucket_id,name) values($1,$2)',['site-images',filename]),/row-level security/);
  await user(viewer);
  assert.equal((await db.query('select * from public.site_events')).rows.length,1);
  await assert.rejects(db.query('select public.save_site_sections($1,$2)',[{profile:{}},saved.rows[0].result.updated_at]),/Section access denied/);
  await user(native);await db.query('select public.update_site_member($1,$2,$3)',[editor,['profile'],false]);
  await user(editor);revision=(await db.query('select updated_at::text as revision from public.site_content')).rows[0].revision;
  await assert.rejects(db.query('select public.save_site_sections($1,$2)',[{profile:{name:'Disabled'}},revision]),/Section access denied/);
  await assert.rejects(db.query('insert into storage.objects(bucket_id,name) values($1,$2)',['site-images','images/profile/disabled.png']),/row-level security/);
  await user(native);revision=(await db.query('select updated_at::text as revision from public.site_content')).rows[0].revision;
  const website=await db.query('select public.save_site_sections($1,$2) as result',[{website:{enabled:true,name:'Native site'}},revision]);assert.equal(website.rows[0].result.payload.website.name,'Native site');assert.equal(website.rows[0].result.payload.profile.name,'Allowed');

  // Upgrade existing active members, preserving inactive accounts and unrelated access.
  await db.exec('reset role');
  const inactive='00000000-0000-0000-0000-000000000004';
  await db.query('insert into auth.users(id,email) values($1,$2)',[inactive,'inactive@example.com']);
  await db.query('insert into public.site_members(user_id,name,permissions,active) values($1,$2,$3,false)',[inactive,'Inactive',['profile']]);
  for(let pass=0;pass<2;pass++)await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/access-sites.sql'),'utf8'));
  assert.deepEqual((await db.query('select permissions,active from public.site_members where user_id=$1',[inactive])).rows[0],{permissions:['profile'],active:false});
  assert.deepEqual((await db.query('select permissions from public.site_members where user_id=$1',[viewer])).rows[0].permissions,['reports','website']);
  await user(viewer);assert.equal((await db.query("select public.has_site_permission('website') as allowed")).rows[0].allowed,true);
  // Reapplying earlier migrations must continue accepting Sites.
  await db.exec('reset role');
  for(const file of ['access.sql','access-users.sql'])await db.exec(fs.readFileSync(path.join(__dirname,'../supabase',file),'utf8'));
  await user(native);await db.query('select public.update_site_member($1,$2,$3)',[editor,['website'],true]);
  await user(editor);revision=(await db.query('select updated_at::text as revision from public.site_content')).rows[0].revision;
  const teamSite=await db.query('select public.save_site_sections($1,$2) as result',[{website:{enabled:true,name:'Team site'}},revision]);
  assert.equal(teamSite.rows[0].result.payload.website.name,'Team site');assert.equal(teamSite.rows[0].result.payload.profile.name,'Allowed');
  await assert.rejects(db.query('select public.save_site_sections($1,$2)',[{website:{name:'Stale'}},revision]),/Content changed/);
  for(const patch of [{profile:{name:'Blocked'}},{website:{name:'Mixed'},stays:[]},{permissions:['users']}])await assert.rejects(db.query('select public.save_site_sections($1,$2)',[patch,teamSite.rows[0].result.updated_at]),/Section access denied/);
  await db.query('insert into storage.objects(bucket_id,name) values($1,$2)',['site-images','images/website/team.png']);
  await assert.rejects(db.query('insert into storage.objects(bucket_id,name) values($1,$2)',['site-images','images/profile/blocked.png']),/row-level security/);
  for(const [permissions,active] of [[['website'],false],[['profile'],true]]){
   await user(native);await db.query('select public.update_site_member($1,$2,$3)',[editor,permissions,active]);
   await user(editor);assert.equal((await db.query("select public.has_site_permission('website') as allowed")).rows[0].allowed,false);
   await assert.rejects(db.query('select public.save_site_sections($1,$2)',[{website:{name:'Revoked'}},teamSite.rows[0].result.updated_at]),/Section access denied/);
   await assert.rejects(db.query('insert into storage.objects(bucket_id,name) values($1,$2)',['site-images','images/website/revoked.png']),/row-level security/);
  }
 }finally{await db.close();}
});
