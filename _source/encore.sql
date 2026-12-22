create table public.aq_encore(
 id uuid primary key default gen_random_uuid(), gig text not null,
 songs text not null check(length(songs)<=16000),
 source text not null default '' check(source='' or (length(source)<=600 and source ~ '^https://(www[.])?setlist[.]fm/setlist/[a-zA-Z0-9_/-]+[.]html$')),
 author uuid references public.aq_profiles on delete set null, created timestamptz not null default now(),
 status text not null default 'pending' check(status in ('pending','published','rejected','archived')),
 reviewed timestamptz, reviewer uuid references public.aq_profiles on delete set null,
 check(length(trim(songs))>0 or source<>''));
create unique index aq_one_full on public.aq_encore(gig) where status='published';
create unique index aq_one_proposal on public.aq_encore(author,gig) where status='pending';
alter table public.aq_encore enable row level security;
revoke all on public.aq_encore from public,anon,authenticated;
grant select on public.aq_encore to authenticated;
grant select(gig,songs,source,status) on public.aq_encore to anon;
create policy published on public.aq_encore for select to anon,authenticated using(status='published');
create policy personal on public.aq_encore for select to authenticated using(author=(select public.aq_me()) or (select exists(select from public.aq_roles where uid=auth.uid() and kind='admin' and expires>now())));
create function public.aq_review(entry uuid,approve boolean) returns void language plpgsql security definer set search_path='' as $$
declare g text;
begin
 if not exists(select from public.aq_roles where uid=auth.uid() and kind='admin' and expires>now()) then raise exception 'Tylko administrator';end if;
 select gig into strict g from public.aq_encore where id=entry and status='pending' for update;
 perform pg_advisory_xact_lock(hashtext(g));
 if approve then
 if not exists(select from public.aniquiz_concerts where concert_id=g and deleted_at is null) then raise exception 'Nieaktywny koncert';end if;
 update public.aq_encore set status='archived' where gig=g and status='published';
 end if;
 update public.aq_encore set status=case when approve then 'published' else 'rejected' end,reviewed=now(),reviewer=public.aq_me() where id=entry;
end $$;
create function public.aq_propose(g text,tracks text,link text) returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=public.aq_me(); entry uuid;
begin
 if who is null or not exists(select from public.aniquiz_concerts where concert_id=g and deleted_at is null) then raise exception 'Sprawdź profil i koncert'; end if;
 insert into public.aq_encore(gig,songs,source,author) values(g,btrim(tracks,E' \r\n\t'),trim(link),who)
 on conflict (author,gig) where status='pending' do update set songs=excluded.songs,source=excluded.source,created=now() returning id into entry;
 if exists(select from public.aq_roles where uid=auth.uid() and kind='admin' and expires>now()) then perform public.aq_review(entry,true);end if;
end $$;
create table public.aq_transfers(token uuid primary key default gen_random_uuid(),expires timestamptz not null default now()+interval '5 minutes',issuer uuid not null unique references auth.users on delete cascade);
alter table public.aq_transfers enable row level security;
revoke all on public.aq_transfers from public,anon,authenticated;
create function public.aq_package() returns uuid language plpgsql security definer set search_path='' as $$
declare ticket uuid;
begin
 if not exists(select from public.aq_roles where uid=auth.uid() and kind='admin' and expires>now()) then raise exception 'Tylko administrator'; end if;
 delete from public.aq_transfers where expires<now() or issuer=auth.uid();
 insert into public.aq_transfers(issuer) values(auth.uid()) returning token into ticket;
 return ticket;
end $$;
create function public.aq_download(ticket uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 delete from public.aq_transfers t where token=ticket and t.expires>now() and exists(select from public.aq_roles r where r.uid=t.issuer and kind='admin' and r.expires>now());
 if not found then raise exception 'Paczka wygasła';end if;
 return jsonb_build_object('format','AniQuiz/1','requests',coalesce((select jsonb_agg(jsonb_build_object('id',request_id,'type',request_type,'subject',subject,'details',details,'anime',proposed_data->>'anime_title','artist',proposed_data->>'artist','song',proposed_data->>'song_title') order by created_at) from public.aniquiz_requests where status='pending'),'[]'::jsonb));
end $$;
revoke all on function public.aq_propose(text,text,text),public.aq_review(uuid,boolean),public.aq_package(),public.aq_download(uuid) from public,anon,authenticated;
grant execute on function public.aq_propose(text,text,text),public.aq_review(uuid,boolean),public.aq_package() to authenticated;
grant execute on function public.aq_download(uuid) to anon;
insert into public.aq_encore(gig,songs,source,status) values
('20f460ed01d947be942f07882550701c','','https://www.setlist.fm/setlist/hitsujibungaku/2026/saitama-stadium-2002-star-stage-saitama-japan-43779767.html','published'),
('23049485fb604e4ca25d5130769d3b34','','https://www.setlist.fm/setlist/dish/2026/soga-sports-kouen-sunset-stage-chiba-japan-34b81b3.html','published');