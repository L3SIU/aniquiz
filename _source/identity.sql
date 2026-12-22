create function public.aq_confirm_identity(account uuid,ani bigint,proof uuid,photo text) returns void language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
 select profile into strict target from public.aq_claims where uid=account and challenge=proof and anilist=ani and created>now()-interval '24 hours' for update;
 update public.aq_profiles set owner=account,ani_avatar=coalesce(photo,ani_avatar)
 where id=target and owner is null and anilist=ani and legacy_id=ani and ani<>48857 and public.aq_visible(ani)
 and exists(select from auth.users where id=account and email_confirmed_at is not null);
 if not found then raise exception 'Profil wymaga weryfikacji administratora';end if;
 delete from public.aq_claims where profile=target;
end $$;
revoke all on function public.aq_confirm_identity(uuid,bigint,uuid,text) from public,anon,authenticated;
grant execute on function public.aq_confirm_identity(uuid,bigint,uuid,text) to service_role;