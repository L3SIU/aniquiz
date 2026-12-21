begin;
create table public.aq_roles(uid uuid primary key references auth.users on delete cascade, kind text not null check(kind in ('host','admin')));
create table public.aq_profiles(
 id uuid primary key default gen_random_uuid(), legacy_id bigint unique references public.aniquiz_players(player_id) on delete set null deferrable initially deferred, name text not null check(length(trim(name)) between 1 and 90),
 preset text unique, anilist bigint unique, ani_avatar text check(ani_avatar like 'https://s4.anilist.co/%' or ani_avatar like 'https://s.anilist.co/%'),
 custom_avatar text, owner uuid unique references auth.users on delete set null);
create table public.aq_claims(challenge uuid not null default gen_random_uuid(),uid uuid primary key default auth.uid() references auth.users on delete cascade, profile uuid not null references public.aq_profiles, anilist bigint not null check(anilist>0), ani_avatar text, created timestamptz default now());
create table public.aq_results(id uuid primary key, host uuid not null default auth.uid(), finished timestamptz not null, data jsonb not null, deleted_at timestamptz);
create table public.aq_live(code text primary key check(code ~ '^[A-Z0-9]{6,12}$'),host uuid not null default auth.uid(),data jsonb not null, updated timestamptz not null default now(),closed boolean not null default false);
do $$ declare t text; begin
foreach t in array array['aq_roles','aq_profiles','aq_claims','aq_results','aq_live'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public, anon, authenticated',t);
end loop; end $$;
grant select on public.aq_roles,public.aq_claims,public.aq_results,public.aq_live to authenticated;
grant select(id,name,preset,ani_avatar,custom_avatar,anilist,legacy_id), update(custom_avatar) on public.aq_profiles to authenticated;
grant insert(uid,profile,anilist,ani_avatar),delete on public.aq_claims to authenticated;
grant insert,delete on public.aq_results to authenticated;
grant insert,update on public.aq_live to authenticated;
grant update(deleted_at) on public.aq_results to authenticated;
create policy mine on public.aq_roles for select to authenticated using(uid=auth.uid());
create function public.aq_admin() returns boolean language sql stable set search_path='' as $$
 select exists(select from public.aq_roles where kind='admin' and uid=auth.uid()) $$;
create function public.aq_me() returns uuid language sql stable security definer set search_path='' as $$
 select id from public.aq_profiles where owner=auth.uid() $$;
create function public.aq_visible(pid bigint) returns boolean language sql stable security definer set search_path='' as $$
 select pid is null or exists(select from public.aniquiz_players where player_id=pid and deleted_at is null) $$;
revoke all on function public.aq_visible(bigint) from public,anon;
grant execute on function public.aq_visible(bigint) to authenticated;
create policy roster on public.aq_profiles for select to authenticated using(public.aq_visible(legacy_id));
create policy avatar on public.aq_profiles for update to authenticated using(owner=auth.uid())
 with check(owner=auth.uid() and (custom_avatar is null or custom_avatar=auth.uid()::text||'/avatar.webp'));
create index aq_claim_target on public.aq_claims(profile);
create policy request on public.aq_claims for insert to authenticated with check(uid=auth.uid() and public.aq_me() is null);
create policy pending on public.aq_claims for select to authenticated using(uid=auth.uid() or public.aq_admin());
create policy cancel on public.aq_claims for delete to authenticated using(uid=auth.uid() or public.aq_admin());
create function public.aq_accept(account uuid,target uuid,ani bigint,proof uuid) returns void language plpgsql security definer set search_path='' as $$
declare c public.aq_claims;
begin
 if not exists(select from public.aq_roles where uid=auth.uid() and expires>now() and kind='admin') then raise exception 'Brak uprawnień'; end if;
 select * into strict c from public.aq_claims where uid=account and profile=target and anilist=ani and challenge=proof for update;
 update public.aq_profiles set owner=account,legacy_id=ani,anilist=ani,ani_avatar=coalesce(ani_avatar,c.ani_avatar) where id=target and owner is null and (anilist is null or anilist=ani) and (legacy_id is null or legacy_id=ani);
 if not found then raise exception 'Profil zajęty lub inny AniList';end if;
 if exists(select from public.aniquiz_players where player_id=ani and (deleted_at is not null or provider<>'ANILIST')) then raise exception 'Konflikt identyfikatora';end if;
 insert into public.aniquiz_players(player_id,display_name,provider,avatar_url)
 select ani,name,'ANILIST',ani_avatar from public.aq_profiles where id=target on conflict(player_id) do nothing;
 delete from public.aq_claims where profile=target;
end $$;
create policy games on public.aq_results for select to authenticated using(exists(select from public.aq_roles));
create policy save_game on public.aq_results for insert to authenticated with check(host=auth.uid() and exists(select from public.aq_roles));
create policy soft_delete on public.aq_results for update to authenticated using(public.aq_admin() or (host=auth.uid() and exists(select from public.aq_roles)));
create policy purge on public.aq_results for delete to authenticated using(public.aq_admin());
create policy broadcast on public.aq_live for all to authenticated using(host=auth.uid() and exists(select from public.aq_roles)) with check(host=auth.uid() and exists(select from public.aq_roles));
create function public.aq_watch(room text) returns jsonb language sql stable security definer set search_path='' as $$
 select data||jsonb_build_object('updatedAt',updated,'code',code) from public.aq_live where code=upper(room) and not closed $$;
revoke all on function public.aq_accept(uuid,uuid,bigint,uuid),public.aq_me(),public.aq_admin(),public.aq_watch(text) from public,anon,authenticated;
grant execute on function public.aq_accept(uuid,uuid,bigint,uuid),public.aq_me(),public.aq_admin(),public.aq_watch(text) to authenticated;
grant execute on function public.aq_watch(text) to anon;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('aq-avatars','aq-avatars',true,250000,array['image/webp']);
create policy aq_file on storage.objects for all to authenticated using(bucket_id='aq-avatars' and name=auth.uid()::text||'/avatar.webp' and public.aq_me() is not null)
 with check(bucket_id='aq-avatars' and name=auth.uid()::text||'/avatar.webp' and public.aq_me() is not null);
insert into public.aq_profiles(name,preset) values ('Scoota','Scoota'),('Bulit','Bulit'),('Dafyt','Dafyt'),('Herokac','Herokac'),('Kon','Kon'),('L3SIU','L3SIU'),('MaYxS','MaYxS'),('Pan Kula','Pan Kula'),('Madzia','Madzia'),('Zajec','Zajec'),('Randomizer','Randomizer'),('Robinxon','Robinxon'),('SPI','SPI'),('Szywek','Szywek'),('Widim','Widim'),('Nep','Nep'),('Maciek','Maciek'),('Czarlej','Czarlej'),('Daria','Daria'),('Miki','Miki'),('Kuba','Kuba'),('Mashi','Mashi'),('Nakamura','Nakamura'),('Wojtuś','Wojtuś'),('Wulgi','Wulgi'),('xsasin','xsasin'),('Zubek','Zubek');

alter table public.aq_roles add column expires timestamptz not null default 'infinity';
alter policy mine on public.aq_roles using(uid=auth.uid() and expires>now());
grant select,insert,update on public.aq_roles to service_role;
create function public.aq_temporary_admin(account uuid) returns void language sql set search_path='' as $$
 insert into public.aq_roles(uid,kind,expires) values(account,'admin',now()+interval '8 hours')
 on conflict(uid) do update set expires=excluded.expires where aq_roles.expires<excluded.expires and aq_roles.kind='admin' $$;
revoke all on function public.aq_temporary_admin(uuid) from public,anon,authenticated;
grant execute on function public.aq_temporary_admin(uuid) to service_role;

update public.aq_profiles p set legacy_id=a.player_id,anilist=a.player_id,ani_avatar=a.avatar_url,name=a.display_name
from public.aniquiz_players a where a.deleted_at is null and a.provider='ANILIST' and lower(a.display_name)=lower(p.preset);
insert into public.aq_profiles(legacy_id,name,anilist,ani_avatar)
select player_id,display_name,case when provider='ANILIST' then player_id end,avatar_url from public.aniquiz_players where deleted_at is null on conflict(legacy_id) do nothing;

create function public.aq_from_player() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.deleted_at is null then
 insert into public.aq_profiles(legacy_id,name,anilist,ani_avatar)
 values(new.player_id,coalesce(nullif(trim(new.display_name),''),'Profil #'||new.player_id),case when new.provider='ANILIST' then new.player_id end,
 case when new.avatar_url like 'https://s4.anilist.co/%' then new.avatar_url end)
 on conflict(legacy_id) do update set name=excluded.name,ani_avatar=excluded.ani_avatar;
 end if;
 return new;
end $$;
revoke all on function public.aq_from_player() from public,anon,authenticated;
create trigger aq_profile_sync after insert or update of display_name,avatar_url,deleted_at on public.aniquiz_players for each row execute function public.aq_from_player();
create function public.aq_library() returns jsonb language plpgsql security definer stable set search_path='' as $$
declare pid bigint;
begin
 select p.legacy_id into strict pid from public.aq_profiles p join public.aniquiz_players a on p.legacy_id=a.player_id where owner=auth.uid() and a.deleted_at is null;
 return jsonb_build_object('tracks',(select jsonb_agg(jsonb_build_array(t.track_key,coalesce(nullif(t.song_title_en,''),t.song_title),t.artist,t.anime_title,coalesce(m.heart,false),coalesce(m.concert,false)) order by t.artist,t.song_title) from public.aniquiz_tracks t left join public.aniquiz_marks m on m.player_id=pid and m.track_key=t.track_key and m.deleted_at is null where t.deleted_at is null),
 'concerts',(select jsonb_agg(jsonb_build_array(c.concert_id,c.artist,c.event_name,c.event_year,x.player_id is not null,c.city) order by c.event_year desc,c.artist) from public.aniquiz_concerts c left join public.aniquiz_concert_attendance x on x.concert_id=c.concert_id and x.player_id=pid and x.deleted_at is null where c.deleted_at is null));
end $$;
create function public.aq_mark(item text,heart_value boolean default null) returns void language plpgsql security definer set search_path='' as $$
declare pid bigint;
begin
 select p.legacy_id into strict pid from public.aq_profiles p join public.aniquiz_players a on p.legacy_id=a.player_id where owner=auth.uid() and a.deleted_at is null;
 if heart_value is not null then
 if not exists(select from public.aniquiz_tracks where track_key=item and deleted_at is null) then raise exception 'Brak utworu'; end if;
 insert into public.aniquiz_marks(player_id,track_key,heart,concert,updated_at) values(pid,item,heart_value,false,now())
 on conflict(player_id,track_key) do update set heart=excluded.heart,deleted_at=null,updated_at=now();
 else
 if not exists(select from public.aniquiz_concerts where concert_id=item and deleted_at is null) then raise exception 'Brak koncertu'; end if;
 insert into public.aniquiz_concert_attendance(player_id,concert_id,updated_at) values(pid,item,now())
 on conflict(concert_id,player_id) do update set deleted_at=null,updated_at=now();
 insert into public.aniquiz_marks(player_id,track_key,heart,concert,updated_at)
 select distinct pid,s.track_key,false,true,now() from public.aniquiz_concert_setlist s where s.concert_id=item and s.deleted_at is null and s.track_key is not null and s.track_key<>''
 on conflict(player_id,track_key) do update set concert=true,deleted_at=null,updated_at=now();
 end if;
end $$;
revoke all on function public.aq_library(),public.aq_mark(text,boolean) from public,anon;
grant execute on function public.aq_library(),public.aq_mark(text,boolean) to authenticated;
commit;
