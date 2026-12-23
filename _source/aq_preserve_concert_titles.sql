create or replace function public.aq_guard_archived_title() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.track_key=old.track_key and new.track_data->>'archived'='true'
 and new.song_title='Nierozpoznany utwór z wcześniejszej bazy'
 and nullif(old.song_title,'') is not null and old.song_title<>new.song_title then
  new.song_title:=old.song_title;
  new.song_title_en:=old.song_title_en;
  new.artist:=old.artist;
  new.anime_title:=old.anime_title;
  new.anime_title_pl:=old.anime_title_pl;
  new.anilist_id:=old.anilist_id;
 end if;
 return new;
end $$;
revoke all on function public.aq_guard_archived_title() from public,anon,authenticated;
create trigger aq_guard_archived_title before update on public.aniquiz_tracks
for each row execute function public.aq_guard_archived_title();
with evidence as (
 select distinct track_key,song_title,artist,anime_title,anilist_id
 from public.aniquiz_concert_setlist where deleted_at is null and track_key in
 ('fe8cb9808f297d89125b531dcc9a7def','5820bf19443910d43de3ef17ad2f5eee')
), verified as (select *,count(*) over(partition by track_key) as n from evidence)
update public.aniquiz_tracks t set song_title=s.song_title,artist=s.artist,anime_title=s.anime_title,
 anilist_id=s.anilist_id,updated_at=now() from verified s
where t.track_key=s.track_key and s.n=1 and s.song_title in ('Emperor Time','Alicia')
 and t.deleted_at is null and t.track_data->>'archived'='true'
 and t.song_title='Nierozpoznany utwór z wcześniejszej bazy';