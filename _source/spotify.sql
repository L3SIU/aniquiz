create or replace function public.aq_import_hearts(keys text[], expected_profile uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare pid bigint; added integer; valid integer;
begin
 if keys is null or cardinality(keys) not between 1 and 10000 then raise exception 'Nieprawidłowa liczba utworów'; end if;
 select p.legacy_id into strict pid from public.aq_profiles p join public.aniquiz_players a on p.legacy_id=a.player_id
 where p.merged_into is null and p.owner=auth.uid() and p.id=expected_profile and a.deleted_at is null for share of p,a;
 with chosen as materialized (
   select t.track_key from public.aniquiz_tracks t where t.track_key=any(keys) and t.deleted_at is null order by t.track_key for share
 ), saved as (
   insert into public.aniquiz_marks as m(player_id,track_key,heart,concert,updated_at)
   select pid,track_key,true,false,now() from chosen order by track_key
   on conflict(player_id,track_key) do update set heart=true,deleted_at=null,updated_at=now(),
    concert=case when m.deleted_at is null then m.concert else false end
    where m.heart is not true or m.deleted_at is not null
   returning track_key
 ) select (select count(*) from chosen),(select count(*) from saved) into valid,added;
 return jsonb_build_object('added',added,'existing',valid-added,'missing',(select count(distinct k) from unnest(keys) k)-valid);
end $$;
revoke all on function public.aq_import_hearts(text[],uuid) from public,anon;
grant execute on function public.aq_import_hearts(text[],uuid) to authenticated;
