alter table public.aq_profiles add column mal text, add column ani_handle text;
grant select(mal,ani_handle) on public.aq_profiles to authenticated;
create unique index aq_mal_unique on public.aq_profiles(lower(mal)) where mal is not null;
create unique index aq_handle_unique on public.aq_profiles(lower(ani_handle)) where ani_handle is not null;
update public.aq_profiles set ani_handle=name where anilist is not null and merged_into is null and name not like 'Profil #%';
update public.aq_profiles set nickname=v.nick,aka=v.aliases,mal=v.mal,ani_handle=v.handle from (values
('Blonzej','Błażej','{}'::text[],null::text,'Blonzej'),
('Czarlej','Czarlej',array['Łysy'],null,'Charlej'),
('Daria','Daria','{}',null,'dariashoujo'),
('Luxienne','Maria','{}',null,'Luxienne'),
('Nep','Nep','{}','Wizio',null),
('SPI','Śpi',array['C Z M I E L E W S K'],'spi',null),
('Otoshigami','Tosiek',array['Otoshigami'],'OtoshigamiXA','Otoshigami'),
('Zubek13','Zubek','{}',null,'Zubek13'),
('Widim','Widim',array['Wojtek'],'WiDim22',null),
('Pan Kula','Pan Kula',array['Mr. Ball'],'Pastafarianin',null)
) v(n,nick,aliases,mal,handle) where name=v.n and merged_into is null;
update public.aniquiz_players set deleted_at=now() where player_id=229984;
create or replace function public.aq_from_player() returns trigger language plpgsql security definer set search_path='' as $$
declare h text; photo text;
begin
 if new.deleted_at is not null then return new; end if;
 h:=coalesce(nullif(trim(new.source_username),''),nullif(trim(new.display_name),''),'Profil #'||new.player_id);
 photo:=case when new.avatar_url like 'https://s4.anilist.co/%' then new.avatar_url end;
 if new.provider='ANILIST' then
 update public.aq_profiles set legacy_id=new.player_id,anilist=new.player_id,name=h,ani_avatar=coalesce(photo,ani_avatar)
 where legacy_id is null and anilist is null and lower(ani_handle)=lower(h) and merged_into is null;
 if found then return new;end if;
 end if;
 insert into public.aq_profiles(legacy_id,name,anilist,ani_avatar)
 values(new.player_id,h,case when new.provider='ANILIST' then new.player_id end,photo)
 on conflict(legacy_id) do update set name=coalesce(aq_profiles.ani_handle,excluded.name),ani_avatar=coalesce(excluded.ani_avatar,aq_profiles.ani_avatar);
 return new;
end $$;
set constraints all deferred;
update public.aq_profiles set legacy_id=case mal when 'Wizio' then -27061639030 when 'spi' then -56849245044 when 'WiDim22' then -17370423075 when 'Pastafarianin' then -12813938615 end
where mal is not null and legacy_id is null;
insert into public.aniquiz_players(player_id,provider,display_name,source_username)
select legacy_id,'MAL',nickname,mal from public.aq_profiles where mal is not null and legacy_id<0;
create table public.aq_titles(ani bigint primary key, english text, romaji text);
alter table public.aq_titles enable row level security;
revoke all on public.aq_titles from public,anon,authenticated;
grant all on public.aq_titles to service_role;
create function public.aq_titles_batch() returns table(ani bigint) language sql stable security definer set search_path='' as $$
select distinct t.anilist_id from public.aniquiz_tracks t where t.deleted_at is null and t.anilist_id>0 and not exists(select from public.aq_titles a where a.ani=t.anilist_id) order by 1 limit 50
$$;
revoke all on function public.aq_titles_batch() from public,anon,authenticated;
grant execute on function public.aq_titles_batch() to service_role;
create or replace function public.aq_library_context() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select from public.aq_profiles p join public.aniquiz_players a on p.legacy_id=a.player_id where p.owner=auth.uid() and a.deleted_at is null) then raise exception 'Brak profilu'; end if;
 return jsonb_build_object(
 'setlist',(select jsonb_agg(jsonb_build_array(concert_id,track_key,song_title,artist,anime_title) order by concert_id,sort_order) from public.aniquiz_concert_setlist where deleted_at is null),
 'info',(select jsonb_object_agg(track_key,jsonb_build_array(track_number,song_title,anime_title_pl,a.english,a.romaji)) from public.aniquiz_tracks t left join public.aq_titles a on a.ani=t.anilist_id where deleted_at is null),
 'venues',(select jsonb_object_agg(concert_id,venue) from public.aniquiz_concerts where deleted_at is null));
end $$;
revoke all on function public.aq_library_context() from public,anon;
grant execute on function public.aq_library_context() to authenticated;
