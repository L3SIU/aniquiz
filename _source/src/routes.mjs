// Each path has its own static entry point on GitHub Pages.
export const pages={
 profile:['profil','Profil gracza'],hearts:['serduszka','Serduszka'],
 dates:['koncerty','Koncerty'],saved:['baza','Moja baza'],
 spotify:['spotify','Import ze Spotify'],settings:['ustawienia','Ustawienia konta'],
 admin:['administracja','Administracja'],live:['na-zywo','Gra na żywo'],
 signup:['rejestracja','Rejestracja'],login:['logowanie','Logowanie'],
 counter:['licznik','Licznik punktów']
}
export const pathFor=key=>'/'+pages[key][0]+'/'
export function resolvePage(href){
 const url=new URL(href),params=new URLSearchParams(url.search)
 const slug=url.pathname.replace(/\/index\.html$/,'/').split('/').filter(Boolean).pop()
 const current=Object.keys(pages).find(key=>pages[key][0]===slug)
 if(!current&&slug!=='randomizer')return {params}
 const panel=params.get('panel')
 const key=params.has('live')?'live':params.has('display')?'counter':params.has('reset')?'settings':
  params.has('signup')?'signup':['dates','hearts','saved','spotify','admin','live','settings'].includes(panel)?panel:
  params.has('profil')||params.has('player')||params.has('gig')?'profile':current||'counter'
 if(key!=='counter')params.set('profil','')
 if(key==='signup')params.set('signup','')
 if(!['profile','login','signup','counter'].includes(key))params.set('panel',key)
 url.pathname=pathFor(key)
 for(const flag of ['profil','panel','signup'])if(url.searchParams.has(flag))url.searchParams.delete(flag)
 return {key,params,href:url.href}
}
