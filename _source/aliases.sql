do $$
declare pair record; src uuid; dest uuid;
begin
 lock table public.aq_profiles in share row exclusive mode;
 if exists(select from public.aq_results) or exists(select from public.aq_live) then raise exception 'Sprawdź zapisane gry';end if;
 for pair in select * from (values ('Kuba','kuba335',128546),('Mashi','Mashi30',181627),('Miki','Darthmiki',9892),('Randomizer','Randomizerkun',143103),('Zubek','Zubek13',166410)) t(alias,nick,player) loop
 select id into strict src from public.aq_profiles where preset=pair.alias and legacy_id is null and owner is null and custom_avatar is null;
 select id into strict dest from public.aq_profiles where legacy_id=pair.player and name=pair.nick and preset is null;
 delete from public.aq_profiles where id=src;
 update public.aq_profiles set preset=pair.alias where id=dest;
 end loop;
end $$;
