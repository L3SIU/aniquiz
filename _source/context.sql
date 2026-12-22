create function public.aq_library_context() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select from public.aq_profiles p join public.aniquiz_players a on p.legacy_id=a.player_id where p.owner=auth.uid() and a.deleted_at is null) then raise exception 'Brak profilu'; end if;
 return jsonb_build_object(
 'setlist',(select jsonb_agg(jsonb_build_array(concert_id,track_key,song_title,artist,anime_title) order by concert_id,sort_order) from public.aniquiz_concert_setlist where deleted_at is null),
 'info',(select jsonb_object_agg(track_key,jsonb_build_array(track_number,song_title,anime_title_pl)) from public.aniquiz_tracks where deleted_at is null),
 'venues',(select jsonb_object_agg(concert_id,venue) from public.aniquiz_concerts where deleted_at is null));
end $$;
revoke all on function public.aq_library_context() from public,anon;
grant execute on function public.aq_library_context() to authenticated;
