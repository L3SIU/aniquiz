import Spotify from './spotify.jsx'
import {Invites,Join,usePlayers} from './register'
import {Dashboard,Names,EditName,section,directory,visitor} from './dashboard'
import * as R from 'react'
import Catalog from './catalog'
import {useState as state,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import Home,{freshPlayers} from './page'
import Live from './live'
import {db,ok,demo} from './db'
import './account.css'
import {route as params} from './navigation'
const avatar=p=>p.custom_avatar?db.storage.from('aq-avatars').getPublicUrl(p.custom_avatar).data.publicUrl+'?v='+stamp:p.ani_avatar||''
const stamp=Date.now()
const root=createRoot(document.getElementById('root'))
function Auth(){
 const rows=usePlayers()
 const [signup,set]=state(params.has('signup')),[msg,info]=state(''),[busy,wait]=state(false)
 async function submit(e){
  e.preventDefault();wait(true)
  const {email,password}=Object.fromEntries(new FormData(e.target))
  try{
   const name=email.trim().toLowerCase()
   const address=name.includes('@')?name:rows&&rows.find(p=>[p.nick,p.handle].some(v=>v.toLowerCase()===name))?.login
   if(!address)return info(rows?'Sprawdź nick lub użyj adresu e-mail powiązanego z kontem.':'Odśwież listę graczy i spróbuj ponownie.')
   const data=await ok(db.auth.signInWithPassword({email:address,password}))
   if(data.session){const target=new URL(location.href);target.searchParams.delete('signup');target.hash='';location.replace(target.href)}
   else info('Sprawdź pocztę i potwierdź konto. Potem zaloguj się tutaj.')
  }catch(err){info(err.status===429?'Za dużo prób. Odczekaj kilka minut.':'Nie udało się zalogować. Sprawdź nick lub e-mail i hasło.')}finally{wait(false)}
 }
 return <div className="account"><a href="../">← Portal AniQuiz</a><section><small>ANIQUIZ / KONTO GRACZA</small>{signup?<Join login={()=>{history.replaceState(null,'','/logowanie/');document.title='Logowanie · AniQuiz';set(false);info('')}}/>:<><h1>Zaloguj się</h1><form onSubmit={submit}><label>Nick gracza lub e-mail<input name="email" autoComplete="username" required/></label><label>Hasło<input name="password" type="password" autoComplete="current-password" required/></label><button disabled={busy}>Zaloguj się</button></form><p role="status">{msg}</p><button className="plain" onClick={()=>{history.replaceState(null,'','/rejestracja/');document.title='Rejestracja · AniQuiz';set(true);info('')}}>Załóż konto</button><details><summary>Odzyskiwanie konta z adresem e-mail</summary><window.AniPlus.Password R={R} db={db}/></details></>}</section><Watch/></div>
}
function Watch(){return <form className="watch" action="/na-zywo/" method="get"><input aria-label="Kod gry" placeholder="Kod gry na żywo" name="live" required pattern="[a-zA-Z0-9]{6,12}"/><button>Oglądaj</button></form>}
async function upload(file,user){
 if(!file||!['image/jpeg','image/webp','image/png'].includes(file.type)||file.size>5242880)throw Error('Wybierz JPG, PNG lub WebP do 5 MB.')
 const img=await createImageBitmap(file),size=Math.min(img.width,img.height)
 const c=document.createElement('canvas');c.width=c.height=320
 c.getContext('2d').drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,320,320);img.close()
 const blob=await new Promise(r=>c.toBlob(r,'image/webp',.88)),name=user.id+'/avatar.webp'
 await ok(db.storage.from('aq-avatars').upload(name,blob,{upsert:true,contentType:'image/webp',cacheControl:'60'}))
 return name
}
async function loadLibrary(){
 const [library,ctx]=await Promise.all([ok(db.rpc('aq_library')),ok(db.rpc('aq_library_context'))]); const data={...library,...ctx}
 const saved=new Set()
 for(let start=0;;start+=500){
 const rows=await ok(db.from('aq_collection').select('track_key').order('track_key').range(start,start+499))
 for(const row of rows)saved.add(row.track_key)
 if(rows.length<500)break
 }
 const calendar=Object.fromEntries((await ok(db.from('aq_dates').select('*'))).map(c=>[c.gig,c]))
 return {...data,saved,calendar}
}
function Library({data,run,busy,changeDate}){
 return <Catalog changeDate={changeDate} data={data} busy={busy} heart={(item,heart_value)=>run(()=>ok(db.rpc('aq_mark',{item,heart_value})))}
 attend={(item,title)=>{if(confirm('Potwierdzić obecność na „'+title+'” i oznaczyć utwory z setlisty?'))run(()=>ok(db.rpc('aq_mark',{item,heart_value:null})))}}
 save={(id,add)=>run(()=>ok(add?db.from('aq_collection').insert({track_key:id}):db.from('aq_collection').delete().eq('track_key',id)))}/>
}
function Face({me}){const [broken,fail]=state(false);return avatar(me)&&!broken?<img referrerPolicy="no-referrer" className="face" alt="" src={avatar(me)} onError={()=>fail(true)}/>:<span className="face">{me.name.slice(0,1)}</span>}
function Profile({profiles,me,user,role,claims,initial,target}){
 const [msg,info]=state(''),[busy,wait]=state(false),[data,set]=state(initial)
 async function run(fn,reload=false){wait(true);info('');try{await fn();if(reload)location.reload();else set(await loadLibrary())}catch(e){info(e.message||'Nie udało się zapisać.')}finally{wait(false)}}
 const mine=claims.find(c=>c.uid===user.id)
 async function claim(e){
 e.preventDefault()
 const values=Object.fromEntries(new FormData(e.target))
 await run(async()=>{
 const n=values.nick.trim().replace(/^https?:\/\/anilist\.co\/user\//i,'').replace(/\/$/,'')
 const r=await fetch('https://graphql.anilist.co',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:'query($name:String){User(name:$name){id name avatar{large}}}',variables:{name:n}})})
 const u=(await r.json()).data?.User
 if(!u)throw Error('Nie znaleziono użytkownika AniList. Sprawdź nick i spróbuj ponownie.')
 const profile=profiles.find(p=>p.id===values.profile)
 if((profile.anilist&&profile.anilist!==u.id)||profiles.some(p=>p.anilist===u.id&&p.id!==profile.id))throw Error('Ten nick AniList nie pasuje do wybranego profilu. Sprawdź listę lub skontaktuj się z administratorem.')
 await ok(db.from('aq_claims').insert({profile:profile.id,anilist:u.id,ani_avatar:u.avatar.large}))
 },true)
 }
 async function picture(file){await run(async()=>{let custom_avatar=file?await upload(file,user):null;await ok(db.from('aq_profiles').update({custom_avatar}).eq('id',me.id).select('id').single())},true)}
 const admin=role==='admin', tools=admin&&section==='admin',settings=section==='settings'||params.has('reset')
 async function changeDate(g,d){await ok(db.rpc('aq_date',{g,d}));const calendar={...data.calendar};calendar[g]=d?{first_day:d,last_day:d}:null;set({...data,calendar})}
 const bar=<div className="actions"><span className="over">AniQuiz / {tools?'Administracja':settings?'Ustawienia':'Profil gracza'}</span><Dashboard {...{profiles,me,user,role,claims}}/></div>
 if(target&&data?.readonly)return <div className="account wide">{bar}<section className="identity"><article><Face me={target}/><div><small>PROFIL GRACZA</small><h1>{target.name}</h1><Names p={target}/></div></article><a href="/profil/">Mój profil →</a></section>{admin&&<EditName p={target}/>}<Catalog data={data} changeDate={admin?changeDate:null}/></div>
 return <div className="account wide">{bar}
 {settings&&<><a href="/profil/">← Mój profil</a><window.AniPlus.Password R={R} db={db} user={user}/></>}
 {tools&&<><a href="/profil/">← Mój profil</a><h1>Administracja</h1><Invites/><h2>Zgłoszenia i setlisty</h2><a href="../?tab=admin">Przejrzyj zgłoszenia w portalu →</a><p>Zgłoszenia oczekują w portalu. Program z obsługą kolejki odbiera je podczas synchronizacji.</p>{data&&<window.AniPlus.Profile R={R} data={data} profiles={profiles}/>}</>}
 {!me&&!role&&sessionStorage.getItem('aniquiz_role')==='admin'&&<section><h2>Panel prowadzącego</h2><p>Przypisz profil L3SIU i uprawnienia administratora do konta {user.email}. Wymaga aktywnej sesji administratora portalu.</p><button disabled={busy} onClick={()=>confirm('Przypisać profil L3SIU i uprawnienia administratora do '+user.email+'?')&&run(()=>ok(db.functions.invoke('aq-organizer',{body:{portal:sessionStorage.getItem('aniquiz_token')}})),true)}>Połącz L3SIU z kontem</button></section>}
 {!role&&!params.has('profil')&&<p>Aby prowadzić grę, zaloguj się też jako administrator w portalu i wróć tutaj w tej samej karcie.</p>}
 {section==='live'&&<Watch/>}
 {msg&&<p role="alert">{msg}</p>}
 {me?(!tools&&<section className="identity"><article><Face me={me}/><div><small>{role==='admin'?'ADMINISTRATOR':role==='host'?'PROWADZĄCY':'MÓJ PROFIL'}</small><h1>{me.name}</h1><Names p={me}/></div></article>
 <details><summary>Zmień awatar</summary><label>Własny awatar · widoczny także w wynikach live<input type="file" accept="image/png,image/webp,image/jpeg" disabled={busy} onChange={e=>e.target.files[0]&&picture(e.target.files[0])}/></label>
 {me.custom_avatar&&<button onClick={()=>picture(null)}>Przywróć awatar AniList</button>}</details></section>):
 <section><small>KONTO GRACZA</small><h1>Połącz profil</h1>{mine?<><p>Wniosek o profil {profiles.find(p=>p.id===mine.profile)?.name} czeka na potwierdzenie. Umieść ten kod tymczasowo w opisie swojego profilu AniList, a potem kliknij „Sprawdź kod AniList”. Jeśli profil nie ma jeszcze numeru AniList, wniosek sprawdzi administrator.</p><code>AniQuiz-{mine.challenge}</code> <button className="plain" onClick={()=>navigator.clipboard.writeText('AniQuiz-'+mine.challenge).then(()=>info('Kod skopiowany.'),()=>info('Zaznacz i skopiuj kod ręcznie.'))}>Kopiuj</button> <button disabled={busy} onClick={()=>run(window.AniPlus.verify,true)}>Sprawdź kod AniList</button><p><button className="plain" onClick={()=>run(()=>ok(db.from('aq_claims').delete().eq('uid',user.id)),true)}>Wycofaj wniosek</button></p></>:<form onSubmit={claim}><label>Profil gracza<select name="profile" required defaultValue=""><option disabled value="">Wybierz z listy</option>{profiles.filter(p=>p.legacy_id!==48857).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>Nick lub link AniList<input name="nick" defaultValue={user.user_metadata?.anilist||""} required/></label><p>Po wysłaniu otrzymasz kod do potwierdzenia tożsamości na AniList.</p><button disabled={busy}>Poproś o przypisanie</button></form>}</section>}
 {me&&admin&&settings&&<EditName p={me}/>}
 {data&&!tools&&!settings&&(section==="spotify"&&me?.legacy_id&&!data.readonly?<Spotify {...{data,me}}/>:<Library {...{data,busy,run}} changeDate={admin?changeDate:null}/>)}
 {tools&&<section><h2>Uprawnienia prowadzącego</h2><form onSubmit={e=>{e.preventDefault();const target=new FormData(e.target).get('target');if(confirm('Przyznać dostęp do prowadzenia i wyników na 24 godziny?'))run(async()=>{await ok(db.rpc('aq_host_for_day',{target}));info('Dostęp do prowadzenia przyznany na 24 godziny.')})}}><select name="target" defaultValue="" required><option disabled value="">Wybierz gracza z kontem</option>{profiles.filter(p=>p.id!==me?.id).map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select><button disabled={busy}>Przyznaj na 24 godziny</button></form></section>}
 {tools&&<section><h2>Wnioski o profil ({claims.length})</h2>{claims.map(c=><article key={c.uid}><div>{profiles.find(p=>p.id===c.profile)?.name} · <a target="_blank" rel="noreferrer" href={'https://anilist.co/user/'+c.anilist}>AniList #{c.anilist}</a><p>AniQuiz-{c.challenge}</p></div><button disabled={busy} onClick={()=>{if(confirm('Czy sprawdziłeś kod w opisie AniList i zgodność osoby z profilem?'))run(()=>ok(db.rpc('aq_accept',{account:c.uid,target:c.profile,ani:c.anilist,proof:c.challenge})),true)}}>Zatwierdź</button><button className="plain" onClick={()=>run(()=>ok(db.from('aq_claims').delete().eq('uid',c.uid)),true)}>Odrzuć</button></article>)}</section>}
 {tools&&<Watch/>}</div>
}
async function boot(){
 if(!window.isSecureContext)return <div className="account"><h1>Wymagane HTTPS</h1><a href={'https://aniquiz.pl'+location.pathname+location.search}>Otwórz bezpieczne połączenie</a></div>
 if(params.has('live'))return <Live/>
 if(demo){window.aqHost='demo';return <Home roster={freshPlayers()}/>}
 const {session}=await ok(db.auth.getSession())
 if(!session)return <Auth/>
 if(['/logowanie/','/rejestracja/'].includes(location.pathname)){history.replaceState(null,'','/profil/');document.title='Profil gracza · AniQuiz'}
 const user=session.user;window.aqTitleUser=user.id
 const role=(await ok(db.from('aq_roles').select('kind').maybeSingle()))?.kind
 const profiles=await directory()
 const id=await ok(db.rpc('aq_me')),me=profiles.find(p=>p.id===id)
 if(role&&!params.has('profil')){
 window.aqHost=user.id
 const roster=profiles.map(p=>({...freshPlayers()[0],id:p.id,name:p.name,avatar:avatar(p)}))
 return <><div className="counterDash"><Dashboard {...{profiles,me,user,role}}/></div><Home roster={roster}/></>
 }
 window.AniPlus.setup(db,me,role)
 const claims=await window.AniPlus.match(db,user,profiles,await ok(db.from('aq_claims').select('*')),me)
 let initial=me?.legacy_id?await loadLibrary():null
 const target=profiles.find(p=>p.id===params.get('player'))
 if(target&&target!==me&&initial)initial=await visitor(initial,target)
 return <Profile {...{profiles,me,user,role,claims,initial,target}}/>
}
root.render(<div className="account">Wczytuję AniQuiz…</div>)
boot().then(view=>root.render(view)).catch(()=>root.render(<div className="account"><a href="../">← Portal AniQuiz</a><p>Nie udało się pobrać profili. Sprawdź połączenie i odśwież stronę.</p><button onClick={()=>location.reload()}>Odśwież</button></div>))

