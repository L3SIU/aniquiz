alter table public.aq_profiles add column nickname text check(length(trim(nickname)) between 1 and 90), add column aka text[] not null default '{}', add column merged_into uuid references public.aq_profiles(id);
grant select(nickname,aka) on public.aq_profiles to authenticated;
alter policy roster on public.aq_profiles using(merged_into is null and public.aq_visible(legacy_id));
-- Profile aliases and duplicate mappings are maintained in Supabase, outside this public repository.
create function public.aq_edit_names(target uuid, nick text, aliases text[]) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from public.aq_roles where uid=auth.uid() and kind='admin' and expires>now()) then raise exception 'Tylko administrator';end if;
 if nick is null or length(trim(nick)) not between 1 and 90 or cardinality(aliases)>40 or exists(select from unnest(aliases) as a where length(a)>90) then raise exception 'Sprawdź długość nazw';end if;
 update public.aq_profiles set nickname=trim(nick), aka=array(select trim(a) from unnest(aliases) a where trim(a)<>'') where id=target and merged_into is null;
 if not found then raise exception 'Nie znaleziono profilu'; end if;
end $$;
create table public.aq_dates(gig text primary key, first_day date not null,last_day date not null check(last_day>=first_day));
alter table public.aq_dates enable row level security;
revoke all on public.aq_dates from public,anon,authenticated;
grant select on public.aq_dates to authenticated;
create policy dates on public.aq_dates for select to authenticated using(true);
insert into public.aq_dates select e.gig,x.day::date,x.day::date from public.aq_encore e join (values
('43779763','2026-05-03'),
('43779767','2026-05-03'),
('53779761','2026-05-03'),
('734b8ac1','2026-05-03'),
('7b4b8ac4','2026-05-03'),
('7b4b8abc','2026-05-03'),
('6b4b8abe','2026-05-03'),
('23480c03','2026-05-03'),
('1b4b81b0','2026-05-05'),
('b4b81aa','2026-05-05'),
('b4b81b2','2026-05-05'),
('34b81ab','2026-05-05'),
('b4b81ae','2026-05-05'),
('4b779766','2026-05-03'),
('5b77976c','2026-05-03'),
('4b4bcf4e','2026-05-03'),
('2b480ce6','2026-05-05'),
('b4b81ea','2026-05-05'),
('134b81a9','2026-05-05'),
('34b81b3','2026-05-05')
) x(code,day) on e.source like '%-'||x.code||'.html' where e.status='published';
insert into public.aq_dates select c.concert_id,x.day::date,x.day::date+1 from public.aniquiz_concerts c join (values ('ALI','2026-12-05'),('Reol','2026-12-06'),('Nightmare','2026-12-07')) x(artist,day) using(artist) where c.event_name='Manga Barcelona' and c.event_year=2026 and c.deleted_at is null;
create function public.aq_date(g text,d date) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from public.aq_roles where uid=auth.uid() and kind='admin' and expires>now()) then raise exception 'Tylko administrator';end if;
 if d is null then delete from public.aq_dates where gig=g;return;end if;
 if not exists(select from public.aniquiz_concerts where concert_id=g and event_year=extract(year from d) and deleted_at is null) then raise exception 'Wybierz datę z roku koncertu';end if;
 insert into public.aq_dates values(g,d,d) on conflict(gig) do update set first_day=d,last_day=d;
end $$;
create function public.aq_visit(target uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare pid bigint;
begin
 if public.aq_me() is null then raise exception 'Połącz profil';end if;
 select p.legacy_id into strict pid from public.aq_profiles p where p.id=target and p.merged_into is null and public.aq_visible(p.legacy_id);
 return jsonb_build_object(
 'hearts',coalesce((select jsonb_agg(track_key) from public.aniquiz_marks where player_id=pid and heart and deleted_at is null),'[]'::jsonb),
 'tickets',coalesce((select jsonb_agg(track_key) from public.aniquiz_marks where player_id=pid and concert and deleted_at is null),'[]'::jsonb),
 'gigs',coalesce((select jsonb_agg(concert_id) from public.aniquiz_concert_attendance where player_id=pid and deleted_at is null),'[]'::jsonb));
end $$;
revoke all on function public.aq_visit(uuid),public.aq_date(text,date),public.aq_edit_names(uuid,text,text[]) from public,anon,authenticated;
grant execute on function public.aq_visit(uuid),public.aq_date(text,date),public.aq_edit_names(uuid,text,text[]) to authenticated;
