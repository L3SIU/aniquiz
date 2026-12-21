create table public.aq_collection(
 profile uuid not null default public.aq_me() references public.aq_profiles,
 track_key text not null references public.aniquiz_tracks on delete cascade,
 saved_at timestamptz not null default now(),primary key(profile,track_key));
alter table public.aq_collection enable row level security;
revoke all on public.aq_collection from public,anon,authenticated;
grant select,insert(track_key),delete on public.aq_collection to authenticated;
create policy own_music on public.aq_collection for all to authenticated
 using(profile=(select public.aq_me())) with check(profile=(select public.aq_me()));
create index aq_collection_track on public.aq_collection(track_key);
