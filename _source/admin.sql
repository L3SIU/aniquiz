create or replace function public.aq_temporary_admin(account uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from auth.users where id=account and email_confirmed_at is not null) then raise exception 'Potwierdź e-mail'; end if;
 update public.aq_profiles set owner=account where legacy_id=48857 and anilist=48857 and (owner is null or owner=account);
 if not found then raise exception 'Profil L3SIU jest już zajęty';end if;
 delete from public.aq_claims where uid=account or profile=(select id from public.aq_profiles where legacy_id=48857);
 insert into public.aq_roles(uid,kind,expires) values(account,'admin','infinity')
 on conflict(uid) do update set kind='admin',expires='infinity';
end $$;
revoke all on function public.aq_temporary_admin(uuid) from public,anon,authenticated;
grant execute on function public.aq_temporary_admin(uuid) to service_role;
alter policy request on public.aq_claims with check(uid=auth.uid() and public.aq_me() is null and anilist<>48857 and exists(select from public.aq_profiles p where p.id=profile and p.legacy_id is distinct from 48857 and (p.anilist is null or p.anilist=aq_claims.anilist)));
create function public.aq_host_for_day(target uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from public.aq_roles r join public.aq_profiles p on p.owner=r.uid where r.uid=auth.uid() and r.kind='admin' and p.legacy_id=48857 and r.expires>now()) then raise exception 'Brak uprawnień';end if;
 insert into public.aq_roles(uid,kind,expires) select owner,'host',now()+interval '24 hours' from public.aq_profiles where id=target and owner is not null and legacy_id<>48857
 on conflict(uid) do update set expires=excluded.expires where aq_roles.kind='host';
 if not found then raise exception 'Gracz nie ma przypisanego konta';end if;
end $$;
revoke all on function public.aq_host_for_day(uuid) from public,anon;
grant execute on function public.aq_host_for_day(uuid) to authenticated;
