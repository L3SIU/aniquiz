import {PGlite} from '@electric-sql/pglite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222'
const exec=async q=>db.exec(q), get=async q=>(await db.query(q)).rows[0]
try{
await exec(`create role service_role;create role anon;create role authenticated;create schema auth;create schema storage;
create table auth.users(id uuid primary key);insert into auth.users values('${a}'),('${b}');
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('app.uid',true),'')::uuid$$;
grant usage on schema auth to authenticated;
create table storage.buckets(id text,name text,public boolean,file_size_limit int,allowed_mime_types text[]);create table storage.objects(bucket_id text,name text);
create table aniquiz_players(player_id bigint primary key,display_name text,provider text,avatar_url text,deleted_at timestamptz);
insert into aniquiz_players values(48857,'L3SIU','ANILIST',null,null),(8,'Test','ANILIST',null,null);
create table aniquiz_marks(player_id bigint,track_key text,heart boolean,concert boolean,updated_at timestamptz,deleted_at timestamptz,primary key(player_id,track_key));
create table aniquiz_tracks(track_key text primary key,song_title_en text,song_title text,artist text,anime_title text,deleted_at timestamptz);
create table aniquiz_concerts(concert_id text,artist text,event_name text,event_year int,city text,deleted_at timestamptz);
create table aniquiz_concert_attendance(concert_id text,player_id bigint,updated_at timestamptz,deleted_at timestamptz,primary key(concert_id,player_id));
create table aniquiz_concert_setlist(concert_id text,track_key text,deleted_at timestamptz);
insert into aniquiz_tracks(track_key) values('abc');insert into aniquiz_concerts(concert_id) values('one');insert into aniquiz_concert_setlist values('one','abc',null);`)
await exec(fs.readFileSync('migration.sql','utf8'))
await exec(fs.readFileSync('collection.sql','utf8'))
await exec(`insert into aq_roles(uid,kind) values('${a}','admin');set role authenticated;set app.uid='${b}';`)
let {id}=await get("select id from aq_profiles where name='L3SIU'")
await exec(`insert into aq_claims(profile,anilist) values('${id}',48857)`)
let {challenge}=await get('select challenge from aq_claims')
let accept=`select aq_accept('${b}','${id}',48857,'${challenge}')`
await assert.rejects(exec(accept))
await assert.rejects(exec("select aq_mark('abc',true)"))
await assert.rejects(exec("insert into aq_live(code,data) values('AAAAAA','{}')"))
await exec(`set app.uid='${a}';${accept};insert into aq_live(code,data) values('AAAAAA','{}');set app.uid='${b}';select aq_mark('abc',true);select aq_mark('one');`)
assert.deepEqual((await get('select aq_library() d')).d.tracks[0].slice(4),[true,true])
await exec("insert into aq_collection(track_key) values('abc')")
assert.equal((await get('select count(*) n from aq_collection')).n,1)
await assert.rejects(exec('select aq_temporary_admin(auth.uid())'))
await exec("select aq_mark('abc',false)")
assert.deepEqual((await get('select aq_library() d')).d.tracks[0].slice(4),[false,true])
await exec(`set app.uid='${a}'`)
assert.equal((await db.query("update aq_profiles set custom_avatar=null where name='L3SIU' returning id")).rows.length,0)
assert.equal((await get('select count(*) n from aq_collection')).n,0)
const next=(await get("select id from aq_profiles where name='Scoota'")).id
await exec(`insert into aq_claims(profile,anilist) values('${next}',777)`)
const proof=(await get('select challenge from aq_claims')).challenge
await exec(`select aq_accept('${a}','${next}',777,'${proof}')`)
assert.equal((await get('select aq_me() id')).id,next)
await exec("reset role;alter table auth.users add column email_confirmed_at timestamptz default now()")
await exec(fs.readFileSync('admin.sql','utf8'))
await assert.rejects(exec(`select aq_temporary_admin('${a}')`))
await exec(`select aq_temporary_admin('${b}');set role authenticated;set app.uid='${b}';`)
assert.equal((await get("select aq_admin() b")).b,true)
await exec('set role anon')
await assert.rejects(exec('select name from aq_profiles'))
assert.equal((await get("select aq_watch('AAAAAA') d")).d.code,'AAAAAA')
console.log('PASS SQL')
}catch(e){console.error(e.message,e.where);process.exitCode=1}finally{await db.close()}
