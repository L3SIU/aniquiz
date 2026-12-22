create table public.aq_invites(profile uuid primary key references public.aq_profiles(id) on delete cascade, digest bytea not null, expires timestamptz not null);
alter table public.aq_invites enable row level security;
revoke all on public.aq_invites from public,anon,authenticated;
create function public.aq_invite(pid uuid) returns text language plpgsql security definer set search_path='' as $$
declare secret text:=gen_random_uuid()::text;
begin
 if not public.aq_admin() then raise exception 'admin';end if;
 perform 1 from public.aq_profiles where id=pid and owner is null and merged_into is null and legacy_id is distinct from 48857 and public.aq_visible(legacy_id) for update;
 if not found then raise exception 'occupied'; end if;
 insert into public.aq_invites values(pid,sha256(convert_to(secret,'UTF8')),now()+interval '24 hours')
 on conflict(profile) do update set digest=excluded.digest,expires=excluded.expires;
 return secret;
end $$;
revoke all on function public.aq_invite(uuid) from public,anon;
grant execute on function public.aq_invite(uuid) to authenticated;

create function public.aq_join_list() returns table(pid uuid, nick text, handle text, ani bigint, free boolean, login text)
language sql stable security definer set search_path='' as $$
 select p.id,coalesce(p.nickname,p.name)::text,p.name::text,p.anilist,p.owner is null,
 case when u.email ~ '^[0-9a-f-]{36}@players\.aniquiz\.invalid$' and u.raw_app_meta_data->>'aq_pid'=p.id::text then u.email::text end
 from public.aq_profiles p left join auth.users u on u.id=p.owner
 where p.merged_into is null and public.aq_visible(p.legacy_id) and p.legacy_id is distinct from 48857 order by 2
$$;
revoke all on function public.aq_join_list() from public;
grant execute on function public.aq_join_list() to anon,authenticated;

create function public.aq_join_check(pid uuid, invitation text, ani bigint, account uuid default null) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.aq_profiles p where p.id=pid and p.owner is null and p.merged_into is null and public.aq_visible(p.legacy_id) and p.legacy_id is distinct from 48857
 and ((ani is not null and ani=p.anilist and ani=p.legacy_id) or (ani is null and exists(select from public.aq_invites i where i.profile=pid and i.expires>now() and i.digest=sha256(convert_to(invitation,'UTF8'))))) for update;
 if not found then return false;end if;
 if account is null then return true;end if;
 if not exists(select from auth.users u where u.id=account and u.raw_app_meta_data->>'aq_pid'=pid::text and u.email ~ '^[0-9a-f-]{36}@players\.aniquiz\.invalid$' and u.email_confirmed_at is not null) then return false;end if;
 update public.aq_profiles set owner=account where id=pid and owner is null;
 if not found then return false;end if;
 delete from public.aq_invites where profile=pid;
 delete from public.aq_claims where profile=pid;
 return true;
end $$;
revoke all on function public.aq_join_check(uuid,text,bigint,uuid) from public,anon,authenticated;
grant execute on function public.aq_join_check(uuid,text,bigint,uuid) to service_role;
